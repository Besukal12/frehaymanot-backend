import type { Request, Response } from "express";
import { z } from "zod";
import { validationError } from "../auth/auth.service.js";
import { prisma } from "../../config/prisma.js";
import { ethiopianToGregorian } from "../../lib/ethiopianCalendar.js";
import { EventStatus, UserStatus } from "../../generated/prisma/enums.js";
import {
  BadRequestError,
  NotFoundError,
  UnauthorizedError,
  ConflictError,
} from "../../core/CustomError.js";
import { CreateEventSchema, UpdateEventSchema } from "./events.schema.js";
import { singleParam } from "../../lib/expressParams.js";

function parse<T>(schema: z.ZodType<T>, input: unknown): T {
  const result = schema.safeParse(input);
  if (!result.success) throw validationError(result.error.issues);
  return result.data;
}

function actorId(req: Request): string {
  if (!req.auth) throw new UnauthorizedError("Authentication required.");
  return req.auth.userId;
}

function toDate(value: z.infer<typeof CreateEventSchema>["startsAt"]): Date {
  const date = ethiopianToGregorian(value);
  if (value.hour !== undefined) date.setUTCHours(value.hour, value.minute ?? 0, 0, 0);
  return date;
}

export async function CreateEvent(req: Request, res: Response) {
  const data = parse(CreateEventSchema, req.body);
  const startsAt = toDate(data.startsAt);
  const endsAt = toDate(data.endsAt);
  const visibleFrom = toDate(data.visibleFrom);
  const visibleUntil = toDate(data.visibleUntil);
  if (endsAt < startsAt) throw new BadRequestError("Event end date is before start date.");
  if (visibleUntil < visibleFrom) throw new BadRequestError("Visibility end is before visibility start.");

  const event = await prisma.event.create({
    data: {
      title: data.title,
      description: data.description,
      startsAt,
      endsAt,
      location: data.location,
      visibleFrom,
      visibleUntil,
      status: EventStatus.DRAFT,
      createdById: actorId(req),
    },
  });
  res.status(201).json(event);
}

export async function ListEvents(req: Request, res: Response) {
  const page = Math.max(1, Number(req.query.page ?? 1));
  const limit = Math.min(100, Math.max(1, Number(req.query.limit ?? 20)));
  const now = new Date();
  const where = {
    status: EventStatus.PUBLISHED,
    visibleFrom: { lte: now },
    visibleUntil: { gte: now },
  };
  const [items, total] = await Promise.all([
    prisma.event.findMany({
      where,
      orderBy: [{ startsAt: "asc" }, { createdAt: "desc" }],
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.event.count({ where }),
  ]);
  res.status(200).json({
    items,
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
  });
}

export async function GetEvent(req: Request, res: Response) {
  const event = await prisma.event.findUnique({ where: { id: Number(singleParam(req, "id")) } });
  if (!event) throw new NotFoundError("Event not found.");
  res.status(200).json(event);
}

export async function UpdateEvent(req: Request, res: Response) {
  const existing = await prisma.event.findUnique({ where: { id: Number(singleParam(req, "id")) } });
  if (!existing) throw new NotFoundError("Event not found.");
  const data = parse(UpdateEventSchema, req.body);
  const startsAt = data.startsAt ? toDate(data.startsAt) : existing.startsAt;
  const endsAt = data.endsAt ? toDate(data.endsAt) : existing.endsAt;
  const visibleFrom = data.visibleFrom ? toDate(data.visibleFrom) : existing.visibleFrom;
  const visibleUntil = data.visibleUntil ? toDate(data.visibleUntil) : existing.visibleUntil;
  if (endsAt < startsAt) throw new BadRequestError("Event end date is before start date.");
  if (visibleUntil < visibleFrom) throw new BadRequestError("Visibility end is before visibility start.");
  const updated = await prisma.event.update({
    where: { id: existing.id },
    data: {
      ...data,
      startsAt,
      endsAt,
      visibleFrom,
      visibleUntil,
    },
  });
  res.status(200).json(updated);
}

export async function PublishEvent(req: Request, res: Response) {
  const id = Number(singleParam(req, "id"));
  const event = await prisma.event.findUnique({ where: { id } });
  if (!event) throw new NotFoundError("Event not found.");
  if (event.status === EventStatus.ARCHIVED) throw new ConflictError("Archived events cannot be published.");
  const published = await prisma.event.update({
    where: { id },
    data: { status: EventStatus.PUBLISHED },
  });

  try {
    const users = await prisma.user.findMany({
      where: { status: UserStatus.ACTIVE, expoPushToken: { not: null } },
      select: { expoPushToken: true },
    });
    const tokens = [...new Set(users.map((user) => user.expoPushToken).filter((token): token is string => !!token))];
    if (tokens.length > 0) {
      await fetch("https://exp.host/--/api/v2/push/send", {
        method: "POST",
        headers: { Accept: "application/json", "Content-Type": "application/json" },
        body: JSON.stringify(tokens.map((to) => ({
          to,
          title: published.title,
          body: published.description,
          sound: "default",
          data: { eventId: published.id },
        }))),
      });
    }
  } catch {
    // Push delivery is intentionally isolated from the event transaction.
  }
  res.status(200).json(published);
}

export async function ArchiveEvent(req: Request, res: Response) {
  const id = Number(singleParam(req, "id"));
  const event = await prisma.event.update({
    where: { id },
    data: { status: EventStatus.ARCHIVED },
  });
  res.status(200).json(event);
}
