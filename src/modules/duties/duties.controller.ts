import type { Request, Response } from "express";
import { z } from "zod";
import { validationError } from "../auth/auth.service.js";
import { prisma } from "../../config/prisma.js";
import { singleParam } from "../../lib/expressParams.js";
import {
  AssignDutyStudentsSchema,
  CreateDutySchema,
  ExcludeDutyStudentSchema,
} from "./duties.schema.js";
import * as service from "./duties.service.js";
import {
  NotFoundError,
  UnauthorizedError,
  BadRequestError,
} from "../../core/CustomError.js";

function parse<T>(schema: z.ZodType<T>, input: unknown): T {
  const result = schema.safeParse(input);
  if (!result.success) throw validationError(result.error.issues);
  return result.data;
}

function actorId(req: Request): string {
  if (!req.auth) throw new UnauthorizedError("Authentication required.");
  return req.auth.userId;
}

export async function CreateDuty(req: Request, res: Response) {
  const data = parse(CreateDutySchema, req.body);
  const duty = await service.createDuty(actorId(req), data);
  res.status(201).json(duty);
}

export async function ListDutyClasses(_req: Request, res: Response) {
  const classes = await prisma.class.findMany({
    where: { isActive: true },
    select: { id: true, name: true, type: true },
    orderBy: [{ type: "asc" }, { name: "asc" }],
  });
  res.status(200).json({ items: classes });
}

export async function CalculateDutyEligibility(req: Request, res: Response) {
  const items = await service.calculateEligibility(singleParam(req, "id"));
  res.status(200).json({ items });
}

export async function GetDutyEligibility(req: Request, res: Response) {
  const duty = await prisma.duty.findUnique({ where: { id: singleParam(req, "id") } });
  if (!duty) throw new NotFoundError("Duty not found.");
  const items = await prisma.dutyEligibilityDecision.findMany({
    where: { dutyId: singleParam(req, "id") },
    include: {
      student: {
        select: {
          id: true,
          fullName: true,
          dateOfBirth: true,
          membershipStatus: true,
          user: { select: { phone: true, status: true } },
        },
      },
    },
    orderBy: [{ eligible: "desc" }, { decidedAt: "desc" }],
  });
  res.status(200).json({ items });
}

export async function ExcludeDutyStudent(req: Request, res: Response) {
  const data = parse(ExcludeDutyStudentSchema, req.body);
  const decision = await service.excludeStudent(
    singleParam(req, "id"),
    singleParam(req, "studentId"),
    actorId(req),
    data.category,
    data.reason,
  );
  res.status(200).json(decision);
}

export async function AssignDutyStudents(req: Request, res: Response) {
  const data = parse(AssignDutyStudentsSchema, req.body);
  const assignments = await service.assignStudents(
    singleParam(req, "id"),
    actorId(req),
    data.studentIds,
    data.mezmurIds,
    data.allowDuplicate,
  );
  res.status(201).json({ items: assignments });
}

export async function CancelDutyAssignment(req: Request, res: Response) {
  const assignment = await prisma.dutyAssignment.findUnique({
    where: { id: singleParam(req, "assignmentId") },
  });
  if (!assignment) throw new NotFoundError("Duty assignment not found.");
  const reason = typeof req.body?.reason === "string"
    ? req.body.reason.trim()
    : "";
  if (reason.length < 3) throw new BadRequestError("A cancellation reason is required.");
  const updated = await prisma.dutyAssignment.update({
    where: { id: singleParam(req, "assignmentId") },
    data: {
      status: "CANCELLED",
      cancelledById: actorId(req),
      cancelledAt: new Date(),
      cancellationReason: reason,
    },
  });
  res.status(200).json(updated);
}

export async function CompleteDutyAssignment(req: Request, res: Response) {
  const assignment = await prisma.dutyAssignment.findUnique({
    where: { id: singleParam(req, "assignmentId") },
  });
  if (!assignment) throw new NotFoundError("Duty assignment not found.");
  const updated = await prisma.dutyAssignment.update({
    where: { id: singleParam(req, "assignmentId") },
    data: { status: "COMPLETED", completedAt: new Date() },
  });
  res.status(200).json(updated);
}

export async function ListDuties(req: Request, res: Response) {
  const page = Math.max(1, Number(req.query.page ?? 1));
  const limit = Math.min(100, Math.max(1, Number(req.query.limit ?? 20)));
  const [items, total] = await Promise.all([
    prisma.duty.findMany({
      orderBy: [{ dutyDate: "desc" }, { createdAt: "desc" }],
      skip: (page - 1) * limit,
      take: limit,
      include: {
        assignments: true,
        mezmurAssignments: { include: { mezmur: true } },
      },
    }),
    prisma.duty.count(),
  ]);
  res.status(200).json({
    items,
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
  });
}

export async function GetDuty(req: Request, res: Response) {
  const duty = await prisma.duty.findUnique({
    where: { id: singleParam(req, "id") },
    include: {
      assignments: { include: { student: true } },
      mezmurAssignments: { include: { mezmur: true } },
    },
  });
  if (!duty) throw new NotFoundError("Duty not found.");
  res.status(200).json(duty);
}

export async function MyDuties(req: Request, res: Response) {
  const student = await prisma.student.findUnique({
    where: { userId: actorId(req) },
  });
  if (!student) throw new NotFoundError("Student profile not found.");
  const assignments = await prisma.dutyAssignment.findMany({
    where: { studentId: student.id },
    include: {
      duty: {
        include: {
          mezmurAssignments: { include: { mezmur: true } },
        },
      },
    },
    orderBy: [{ assignedAt: "desc" }],
  });
  res.status(200).json({ items: assignments });
}
