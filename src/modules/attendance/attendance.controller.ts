import type { Request, Response } from "express";
import { z } from "zod";
import { validationError } from "../auth/auth.service.js";
import { prisma } from "../../config/prisma.js";
import {
  AttendanceMethod,
  AttendanceStatus,
  PermissionType,
  SessionStatus,
  SessionType,
} from "../../generated/prisma/enums.js";
import {
  BadRequestError,
  NotFoundError,
  UnauthorizedError,
} from "../../core/CustomError.js";
import { ethiopianToGregorian } from "../../lib/ethiopianCalendar.js";
import { singleParam } from "../../lib/expressParams.js";
import { ethiopianMonthRange } from "../../lib/ethiopianCalendar.js";
import {
  CreateSessionSchema,
  UpdateSessionSchema,
  SubmitQrAttendanceSchema,
  ManualAttendanceSchema,
  CorrectAttendanceSchema,
  PermissionSchema,
} from "./attendance.schema.js";
import * as service from "./attendance.service.js";

function parse<T>(schema: z.ZodType<T>, input: unknown): T {
  const result = schema.safeParse(input);
  if (!result.success) throw validationError(result.error.issues);
  return result.data;
}

function actorId(req: Request): string {
  if (!req.auth) throw new UnauthorizedError("Authentication required.");
  return req.auth.userId;
}

export async function CreateSession(req: Request, res: Response) {
  const data = parse(CreateSessionSchema, req.body);
  const session = await service.createSession(actorId(req), data);
  res.status(201).json(session);
}

export async function ListSessions(req: Request, res: Response) {
  const page = Math.max(1, Number(req.query.page ?? 1));
  const limit = Math.min(100, Math.max(1, Number(req.query.limit ?? 20)));
  const status = req.query.status as SessionStatus | undefined;
  const classId = req.query.classId ? Number(req.query.classId) : undefined;
  const where = {
    ...(status ? { status } : {}),
    ...(classId ? { classId } : {}),
  };
  const [items, total] = await Promise.all([
    prisma.learningSession.findMany({
      where,
      orderBy: [{ sessionDate: "desc" }, { normalClosesAt: "desc" }],
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.learningSession.count({ where }),
  ]);
  res.status(200).json({
    items,
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
  });
}

export async function GetSession(req: Request, res: Response) {
  const session = await prisma.learningSession.findUnique({
    where: { id: singleParam(req, "id") },
    include: { class: true, attendance: true },
  });
  if (!session) throw new NotFoundError("Session not found.");
  res.status(200).json(session);
}

export async function UpdateSession(req: Request, res: Response) {
  const data = parse(UpdateSessionSchema, req.body);
  const existing = await prisma.learningSession.findUnique({
    where: { id: singleParam(req, "id") },
  });
  if (!existing) throw new NotFoundError("Session not found.");
  if (existing.status === SessionStatus.FINALIZED) {
    throw new BadRequestError("Finalized sessions cannot be edited.");
  }

  const sessionDate = data.sessionDate
    ? ethiopianToGregorian(data.sessionDate)
    : existing.sessionDate;
  const start = data.sessionStartTime
    ? new Date(data.sessionStartTime)
    : existing.normalClosesAt;
  if (Number.isNaN(start.getTime())) throw new BadRequestError("Invalid session start time.");

  const updated = await prisma.learningSession.update({
    where: { id: singleParam(req, "id") },
    data: {
      ...(data.title !== undefined ? { title: data.title } : {}),
      sessionDate,
      normalClosesAt: start,
      qrOpensAt: new Date(start.getTime() - 30 * 60 * 1000),
      ...(data.includeInCeremonyEligibility !== undefined
        ? { includeInCeremonyEligibility: data.includeInCeremonyEligibility }
        : {}),
      ...(data.status ? { status: data.status as SessionStatus } : {}),
    },
  });
  res.status(200).json(updated);
}

export async function OpenNormalQr(req: Request, res: Response) {
  res.status(200).json(await service.openNormalQr(singleParam(req, "id")));
}

export async function OpenLateQr(req: Request, res: Response) {
  res.status(200).json(await service.openLateQr(singleParam(req, "id")));
}

export async function SubmitQr(req: Request, res: Response) {
  const data = parse(SubmitQrAttendanceSchema, req.body);
  const record = await service.submitQrAttendance(actorId(req), data);
  res.status(201).json(record);
}

export async function RecordManual(req: Request, res: Response) {
  const data = parse(ManualAttendanceSchema, req.body);
  const session = await prisma.learningSession.findUnique({
    where: { id: singleParam(req, "id") },
  });
  if (!session) throw new NotFoundError("Session not found.");
  if (session.status === SessionStatus.CANCELLED) {
    throw new BadRequestError("Cannot record attendance for a cancelled session.");
  }
  const record = await prisma.attendanceRecord.upsert({
    where: {
      sessionId_studentId: {
        sessionId: singleParam(req, "id"),
        studentId: data.studentId,
      },
    },
    update: {
      status: data.status as AttendanceStatus,
      method: AttendanceMethod.MANUAL,
      updatedById: actorId(req),
    },
    create: {
      sessionId: singleParam(req, "id"),
      studentId: data.studentId,
      status: data.status as AttendanceStatus,
      method: AttendanceMethod.MANUAL,
      markedById: actorId(req),
    },
  });
  res.status(201).json(record);
}

export async function FinalizeSession(req: Request, res: Response) {
  res.status(200).json(
    await service.finalizeSession(singleParam(req, "id"), actorId(req)),
  );
}

export async function CorrectAttendance(req: Request, res: Response) {
  const data = parse(CorrectAttendanceSchema, req.body);
  const current = await prisma.attendanceRecord.findUnique({
    where: { id: singleParam(req, "id") },
  });
  if (!current) throw new NotFoundError("Attendance record not found.");
  if (current.status === data.status) {
    res.status(200).json(current);
    return;
  }

  const record = await prisma.$transaction(async (tx) => {
    const updated = await tx.attendanceRecord.update({
      where: { id: singleParam(req, "id") },
      data: {
        status: data.status as AttendanceStatus,
        method: AttendanceMethod.MANUAL,
        updatedById: actorId(req),
      },
    });
    await tx.auditLog.create({
      data: {
        actorUserId: actorId(req),
        action: "ATTENDANCE_RECORD_CORRECTED",
        entityType: "AttendanceRecord",
        entityId: singleParam(req, "id"),
        metadata: { from: current.status, to: data.status },
      },
    });
    return updated;
  });
  res.status(200).json(record);
}

export async function StudentHistory(req: Request, res: Response) {
  const records = await prisma.attendanceRecord.findMany({
    where: { studentId: singleParam(req, "studentId") },
    include: { session: { include: { class: true } } },
    orderBy: { createdAt: "desc" },
  });
  res.status(200).json({ items: records });
}

export async function AssignPermission(req: Request, res: Response) {
  const data = parse(PermissionSchema, req.body);
  const studentId = singleParam(req, "studentId");
  if (data.type === "ONE_SESSION_ABSENCE" || data.type === "ONE_SESSION_LATE") {
    if (!data.sessionId) throw new BadRequestError("sessionId is required.");
  }
  if (data.type === "RECURRING_LATE") {
    if (!data.classId || !data.validFrom || !data.validUntil) {
      throw new BadRequestError("classId, validFrom and validUntil are required.");
    }
  }

  const permission = await prisma.studentPermission.create({
    data: {
      studentId,
      type: data.type as PermissionType,
      sessionId: data.sessionId,
      classId: data.classId,
      validFrom: data.validFrom ? ethiopianToGregorian(data.validFrom) : null,
      validUntil: data.validUntil ? ethiopianToGregorian(data.validUntil) : null,
      assignedById: actorId(req),
      note: data.note,
    },
  });
  res.status(201).json(permission);
}

export async function ListPermissions(req: Request, res: Response) {
  const permissions = await prisma.studentPermission.findMany({
    where: { studentId: singleParam(req, "studentId") },
    orderBy: { createdAt: "desc" },
  });
  res.status(200).json({ items: permissions });
}

export async function RevokePermission(req: Request, res: Response) {
  const permission = await prisma.studentPermission.findUnique({
    where: { id: singleParam(req, "id") },
  });
  if (!permission) throw new NotFoundError("Permission not found.");
  const updated = await prisma.studentPermission.update({
    where: { id: singleParam(req, "id") },
    data: { isActive: false },
  });
  res.status(200).json(updated);
}

export async function ClassAttendance(req: Request, res: Response) {
  const classId = Number(singleParam(req, "classId"));
  if (!Number.isInteger(classId) || classId < 1) {
    throw new BadRequestError("Invalid class ID.");
  }
  const records = await prisma.attendanceRecord.findMany({
    where: { session: { classId, status: SessionStatus.FINALIZED } },
    include: { student: true, session: true },
    orderBy: { createdAt: "desc" },
  });
  res.status(200).json({ items: records });
}

export async function MonthlyAttendance(req: Request, res: Response) {
  const year = Number(req.query.year);
  const month = Number(req.query.month);
  if (!year || month < 1 || month > 13) {
    throw new BadRequestError("Ethiopian year and month are required.");
  }
  const range = ethiopianMonthRange(year, month);
  const records = await prisma.attendanceRecord.findMany({
    where: {
      session: {
        status: SessionStatus.FINALIZED,
        sessionDate: { gte: range.start, lte: range.end },
      },
    },
    include: { session: true, student: true },
  });
  res.status(200).json({ items: records });
}

export async function AbsenceReport(req: Request, res: Response) {
  const records = await prisma.attendanceRecord.findMany({
    where: {
      status: AttendanceStatus.ABSENT,
      session: { status: SessionStatus.FINALIZED },
    },
    include: { student: true, session: true },
    orderBy: [{ studentId: "asc" }, { createdAt: "desc" }],
  });
  res.status(200).json({ items: records });
}

export async function CeremonyEligibility(req: Request, res: Response) {
  const records = await prisma.attendanceRecord.findMany({
    where: {
      status: { in: [AttendanceStatus.PRESENT, AttendanceStatus.LATE, AttendanceStatus.EXCUSED] },
      session: {
        status: SessionStatus.FINALIZED,
        includeInCeremonyEligibility: true,
      },
    },
    include: { student: true },
  });
  const totals = new Map<string, number>();
  for (const record of records) {
    totals.set(record.studentId, (totals.get(record.studentId) ?? 0) + 1);
  }
  res.status(200).json({
    items: [...totals.entries()].map(([studentId, attendedCount]) => ({
      studentId,
      attendedCount,
    })),
  });
}
