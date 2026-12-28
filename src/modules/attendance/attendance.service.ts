import { createHash, randomBytes } from "node:crypto";
import { prisma } from "../../config/prisma.js";
import { env } from "../../config/env.js";
import { ethiopianToGregorian } from "../../lib/ethiopianCalendar.js";
import type { EthiopianDate } from "../../lib/ethiopianCalendar.js";
import {
  AttendanceMethod,
  AttendanceStatus,
  SessionStatus,
  SessionType,
  PermissionType,
  EnrollmentStatus,
} from "../../generated/prisma/enums.js";
import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
  UnauthorizedError,
} from "../../core/CustomError.js";

export function hashQrToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

function distanceMeters(
  latitudeA: number,
  longitudeA: number,
  latitudeB: number,
  longitudeB: number,
): number {
  const toRadians = (value: number) => (value * Math.PI) / 180;
  const earthRadius = 6371000;
  const latDelta = toRadians(latitudeB - latitudeA);
  const lonDelta = toRadians(longitudeB - longitudeA);
  const a =
    Math.sin(latDelta / 2) ** 2 +
    Math.cos(toRadians(latitudeA)) *
      Math.cos(toRadians(latitudeB)) *
      Math.sin(lonDelta / 2) ** 2;
  return earthRadius * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export async function createSession(
  actorId: string,
  data: {
    classId: number;
    sessionDate: EthiopianDate;
    title?: string;
    type: "REGULAR" | "ADDITIONAL";
    sessionStartTime: string;
    includeInCeremonyEligibility: boolean;
  },
) {
  const date = ethiopianToGregorian(data.sessionDate);
  const start = new Date(data.sessionStartTime);
  if (Number.isNaN(start.getTime())) throw new BadRequestError("Invalid session start time.");
  const qrOpensAt = new Date(start.getTime() - 30 * 60 * 1000);

  const classRecord = await prisma.class.findUnique({
    where: { id: data.classId },
    select: { id: true, isActive: true },
  });
  if (!classRecord || !classRecord.isActive) {
    throw new NotFoundError("Class not found.");
  }

  return prisma.learningSession.create({
    data: {
      classId: data.classId,
      sessionDate: date,
      title: data.title,
      type: data.type === "REGULAR" ? SessionType.REGULAR : SessionType.ADDITIONAL,
      status: SessionStatus.PLANNED,
      qrOpensAt,
      normalClosesAt: start,
      includeInCeremonyEligibility: data.includeInCeremonyEligibility,
      createdById: actorId,
    },
  });
}

export async function openNormalQr(sessionId: string) {
  const session = await prisma.learningSession.findUnique({
    where: { id: sessionId },
  });
  if (!session) throw new NotFoundError("Session not found.");
  if (session.status === SessionStatus.FINALIZED) {
    throw new ConflictError("A finalized session cannot reopen a QR window.");
  }
  if (session.status === SessionStatus.CANCELLED) {
    throw new ConflictError("A cancelled session cannot open a QR window.");
  }
  const now = new Date();
  if (now < session.qrOpensAt) throw new BadRequestError("Normal QR window is not open yet.");
  if (now >= session.normalClosesAt) throw new ConflictError("Normal QR window is closed.");

  const token = randomBytes(32).toString("base64url");
  const updated = await prisma.learningSession.update({
    where: { id: sessionId },
    data: {
      status: SessionStatus.OPEN,
      qrTokenHash: hashQrToken(token),
      lateClosesAt: null,
    },
  });
  return { session: updated, token };
}

export async function openLateQr(sessionId: string) {
  const session = await prisma.learningSession.findUnique({
    where: { id: sessionId },
  });
  if (!session) throw new NotFoundError("Session not found.");
  if (session.status === SessionStatus.FINALIZED) {
    throw new ConflictError("A finalized session cannot reopen a QR window.");
  }
  if (session.status === SessionStatus.CANCELLED) {
    throw new ConflictError("A cancelled session cannot open a QR window.");
  }
  const now = new Date();
  if (now < session.normalClosesAt) throw new ConflictError("The late QR window opens after the session start.");

  const token = randomBytes(32).toString("base64url");
  const lateClosesAt = new Date(now.getTime() + 30 * 60 * 1000);
  const updated = await prisma.learningSession.update({
    where: { id: sessionId },
    data: {
      status: SessionStatus.OPEN,
      qrTokenHash: hashQrToken(token),
      lateClosesAt,
    },
  });
  return { session: updated, token };
}

export async function submitQrAttendance(
  studentUserId: string,
  data: { token: string; latitude: number; longitude: number },
) {
  if (env.SCHOOL_LATITUDE === undefined || env.SCHOOL_LONGITUDE === undefined) {
    throw new BadRequestError("School location is not configured.");
  }
  const distance = distanceMeters(
    data.latitude,
    data.longitude,
    env.SCHOOL_LATITUDE,
    env.SCHOOL_LONGITUDE,
  );
  if (distance > 150) throw new ForbiddenError("You are outside the 150 meter attendance area.");

  const tokenHash = hashQrToken(data.token);
  const session = await prisma.learningSession.findFirst({
    where: { qrTokenHash: tokenHash, status: SessionStatus.OPEN },
  });
  if (!session) throw new NotFoundError("QR session is invalid or closed.");

  const now = new Date();
  if (now < session.qrOpensAt) throw new BadRequestError("QR attendance is not open.");
  const lateWindowOpen = session.lateClosesAt !== null && now >= session.normalClosesAt;
  if (lateWindowOpen) {
    if (now > session.lateClosesAt!) throw new ConflictError("The late QR window is closed.");
  } else if (now >= session.normalClosesAt) {
    throw new ConflictError("The normal QR window is closed.");
  }

  const student = await prisma.student.findUnique({
    where: { userId: studentUserId },
  });
  if (!student) throw new UnauthorizedError("A student account is required.");

  const enrolled = await prisma.classEnrollment.findFirst({
    where: {
      studentId: student.id,
      classId: session.classId,
      status: EnrollmentStatus.ACTIVE,
      startsAt: { lte: session.sessionDate },
      OR: [{ endsAt: null }, { endsAt: { gte: session.sessionDate } }],
    },
  });
  if (!enrolled) throw new ForbiddenError("Student is not enrolled in this class.");

  return prisma.attendanceRecord.upsert({
    where: {
      sessionId_studentId: {
        sessionId: session.id,
        studentId: student.id,
      },
    },
    update: {},
    create: {
      sessionId: session.id,
      studentId: student.id,
      status: lateWindowOpen ? AttendanceStatus.LATE : AttendanceStatus.PRESENT,
      method: AttendanceMethod.QR,
      markedById: studentUserId,
    },
  });
}

export async function finalizeSession(sessionId: string, actorId: string) {
  return prisma.$transaction(async (tx) => {
    const session = await tx.learningSession.findUnique({
      where: { id: sessionId },
      include: { class: true },
    });
    if (!session) throw new NotFoundError("Session not found.");
    if (session.status === SessionStatus.FINALIZED) {
      return { alreadyFinalized: true, session };
    }
    if (session.status === SessionStatus.CANCELLED) {
      throw new ConflictError("A cancelled session cannot be finalized.");
    }

    const now = new Date();
    if (session.lateClosesAt && now < session.lateClosesAt) {
      throw new ConflictError("The late QR window is still open.");
    }
    if (!session.lateClosesAt && now < session.normalClosesAt) {
      throw new ConflictError("The session has not started.");
    }

    const roster = await tx.classEnrollment.findMany({
      where: {
        classId: session.classId,
        status: EnrollmentStatus.ACTIVE,
        startsAt: { lte: session.sessionDate },
        OR: [{ endsAt: null }, { endsAt: { gte: session.sessionDate } }],
      },
      select: { studentId: true },
    });

    const existing = await tx.attendanceRecord.findMany({
      where: { sessionId },
      select: { studentId: true, status: true },
    });
    const existingIds = new Set(existing.map((record) => record.studentId));

    const excusedPermissions = await tx.studentPermission.findMany({
      where: {
        sessionId,
        type: PermissionType.ONE_SESSION_ABSENCE,
        isActive: true,
      },
      select: { studentId: true },
    });
    const excusedIds = new Set(excusedPermissions.map((permission) => permission.studentId));

    for (const enrollment of roster) {
      if (existingIds.has(enrollment.studentId)) continue;
      await tx.attendanceRecord.create({
        data: {
          sessionId,
          studentId: enrollment.studentId,
          status: excusedIds.has(enrollment.studentId)
            ? AttendanceStatus.EXCUSED
            : AttendanceStatus.ABSENT,
          method: AttendanceMethod.MANUAL,
          markedById: actorId,
        },
      });
    }

    const finalized = await tx.learningSession.update({
      where: { id: sessionId },
      data: {
        status: SessionStatus.FINALIZED,
        qrTokenHash: null,
        lateClosesAt: null,
      },
    });
    await tx.auditLog.create({
      data: {
        actorUserId: actorId,
        action: "ATTENDANCE_SESSION_FINALIZED",
        entityType: "LearningSession",
        entityId: sessionId,
        metadata: {
          rosterSize: roster.length,
          excusedCount: excusedIds.size,
        },
      },
    });
    return { alreadyFinalized: false, session: finalized };
  });
}
