import { prisma } from "../../config/prisma.js";
import { ethiopianToGregorian } from "../../lib/ethiopianCalendar.js";
import type { EthiopianDate } from "../../lib/ethiopianCalendar.js";
import {
  AttendanceStatus,
  DutyAssignmentStatus,
  DutyStatus,
  DutyType,
  EnrollmentStatus,
  ObligationStatus,
  SessionStatus,
  UserStatus,
} from "../../generated/prisma/enums.js";
import {
  BadRequestError,
  ConflictError,
  NotFoundError,
  UnauthorizedError,
} from "../../core/CustomError.js";
import Logger from "../../core/Logger.js";
import {
  listStudentsWithUnsettledObligations,
  refreshObligationsInTransaction,
} from "../finance/finance.service.js";

type AttendanceRequirement = {
  classIds: number[];
  startDate: EthiopianDate;
  endDate: EthiopianDate;
  minimumAttendance: number;
};

export type CreateDutyInput = {
  title: string;
  type: DutyType;
  dutyDate: EthiopianDate;
  course?: AttendanceRequirement;
  mezmur?: AttendanceRequirement;
  capacity?: number;
};

export function countedStatus(status: AttendanceStatus): boolean {
  return (
    status === AttendanceStatus.PRESENT ||
    status === AttendanceStatus.LATE ||
    status === AttendanceStatus.EXCUSED
  );
}

async function calculateTrack(
  studentIds: string[],
  requirement: AttendanceRequirement,
) {
  const startDate = ethiopianToGregorian(requirement.startDate);
  const endDate = ethiopianToGregorian(requirement.endDate);
  if (endDate < startDate) throw new BadRequestError("The attendance range end date is before its start date.");

  const students = await prisma.student.findMany({
    where: { id: { in: studentIds } },
    select: { id: true },
  });
  const records = await prisma.attendanceRecord.findMany({
    where: {
      studentId: { in: students.map((student) => student.id) },
      session: {
        status: SessionStatus.FINALIZED,
        classId: { in: requirement.classIds },
        sessionDate: { gte: startDate, lte: endDate },
      },
    },
    select: {
      studentId: true,
      status: true,
    },
  });

  const counts = new Map<string, {
    attended: number;
    present: number;
    late: number;
    excused: number;
    absent: number;
  }>();
  for (const studentId of studentIds) {
    counts.set(studentId, { attended: 0, present: 0, late: 0, excused: 0, absent: 0 });
  }
  for (const record of records) {
    const count = counts.get(record.studentId);
    if (!count) continue;
    if (record.status === AttendanceStatus.PRESENT) {
      count.present += 1;
      count.attended += 1;
    } else if (record.status === AttendanceStatus.LATE) {
      count.late += 1;
      count.attended += 1;
    } else if (record.status === AttendanceStatus.EXCUSED) {
      count.excused += 1;
      count.attended += 1;
    } else if (record.status === AttendanceStatus.ABSENT) {
      count.absent += 1;
    }
  }
  return counts;
}

async function getStudentIdsForClasses(classIds: number[]): Promise<string[]> {
  const enrollments = await prisma.classEnrollment.findMany({
    where: {
      classId: { in: classIds },
      status: EnrollmentStatus.ACTIVE,
    },
    select: { studentId: true },
  });
  return [...new Set(enrollments.map((enrollment) => enrollment.studentId))];
}

export async function createDuty(actorId: string, input: CreateDutyInput) {
  if (!input.course && !input.mezmur) {
    throw new BadRequestError("At least one Course or Mezmur requirement is required.");
  }

  const dutyDate = ethiopianToGregorian(input.dutyDate);
  const courseClassIds = input.course?.classIds ?? [];
  const mezmurClassIds = input.mezmur?.classIds ?? [];
  const classes = await prisma.class.findMany({
    where: { id: { in: [...courseClassIds, ...mezmurClassIds] } },
    select: { id: true, type: true, isActive: true },
  });
  const classById = new Map(classes.map((classRecord) => [classRecord.id, classRecord]));
  for (const classId of courseClassIds) {
    const classRecord = classById.get(classId);
    if (!classRecord || !classRecord.isActive || classRecord.type !== "COURSE") {
      throw new NotFoundError(`Course class ${classId} was not found, inactive, or has the wrong type.`);
    }
  }
  for (const classId of mezmurClassIds) {
    const classRecord = classById.get(classId);
    if (!classRecord || !classRecord.isActive || classRecord.type !== "MEZMUR") {
      throw new NotFoundError(`Mezmur class ${classId} was not found, inactive, or has the wrong type.`);
    }
  }

  return prisma.duty.create({
    data: {
      title: input.title,
      type: input.type,
      dutyDate,
      dutyDateYear: input.dutyDate.year,
      dutyDateMonth: input.dutyDate.month,
      dutyDateDay: input.dutyDate.day,
      courseClassIds,
      courseStartYear: input.course?.startDate.year,
      courseStartMonth: input.course?.startDate.month,
      courseStartDay: input.course?.startDate.day,
      courseEndYear: input.course?.endDate.year,
      courseEndMonth: input.course?.endDate.month,
      courseEndDay: input.course?.endDate.day,
      courseMinimumAttendance: input.course?.minimumAttendance,
      mezmurClassIds,
      mezmurStartYear: input.mezmur?.startDate.year,
      mezmurStartMonth: input.mezmur?.startDate.month,
      mezmurStartDay: input.mezmur?.startDate.day,
      mezmurEndYear: input.mezmur?.endDate.year,
      mezmurEndMonth: input.mezmur?.endDate.month,
      mezmurEndDay: input.mezmur?.endDate.day,
      mezmurMinimumAttendance: input.mezmur?.minimumAttendance,
      capacity: input.capacity,
      status: DutyStatus.PLANNED,
      createdById: actorId,
    },
  });
}

export async function calculateEligibility(dutyId: string) {
  const duty = await prisma.duty.findUnique({ where: { id: dutyId } });
  if (!duty) throw new NotFoundError("Duty not found.");

  const courseRequirement = duty.courseClassIds.length > 0 &&
    duty.courseStartYear !== null &&
    duty.courseStartMonth !== null &&
    duty.courseStartDay !== null &&
    duty.courseEndYear !== null &&
    duty.courseEndMonth !== null &&
    duty.courseEndDay !== null &&
    duty.courseMinimumAttendance !== null
    ? {
        classIds: duty.courseClassIds,
        startDate: {
          year: duty.courseStartYear,
          month: duty.courseStartMonth,
          day: duty.courseStartDay,
        },
        endDate: {
          year: duty.courseEndYear,
          month: duty.courseEndMonth,
          day: duty.courseEndDay,
        },
        minimumAttendance: duty.courseMinimumAttendance,
      }
    : undefined;

  const mezmurRequirement = duty.mezmurClassIds.length > 0 &&
    duty.mezmurStartYear !== null &&
    duty.mezmurStartMonth !== null &&
    duty.mezmurStartDay !== null &&
    duty.mezmurEndYear !== null &&
    duty.mezmurEndMonth !== null &&
    duty.mezmurEndDay !== null &&
    duty.mezmurMinimumAttendance !== null
    ? {
        classIds: duty.mezmurClassIds,
        startDate: {
          year: duty.mezmurStartYear,
          month: duty.mezmurStartMonth,
          day: duty.mezmurStartDay,
        },
        endDate: {
          year: duty.mezmurEndYear,
          month: duty.mezmurEndMonth,
          day: duty.mezmurEndDay,
        },
        minimumAttendance: duty.mezmurMinimumAttendance,
      }
    : undefined;

  const candidateIds = [
    ...new Set([
      ...await getStudentIdsForClasses(duty.courseClassIds),
      ...await getStudentIdsForClasses(duty.mezmurClassIds),
    ]),
  ];
  const courseCounts = courseRequirement
    ? await calculateTrack(candidateIds, courseRequirement)
    : undefined;
  const mezmurCounts = mezmurRequirement
    ? await calculateTrack(candidateIds, mezmurRequirement)
    : undefined;
  const unsettledObligations =
    await listStudentsWithUnsettledObligations(candidateIds);

  const decisions = [];
  for (const studentId of candidateIds) {
    const course = courseCounts?.get(studentId) ?? {
      attended: 0, present: 0, late: 0, excused: 0, absent: 0,
    };
    const mezmur = mezmurCounts?.get(studentId) ?? {
      attended: 0, present: 0, late: 0, excused: 0, absent: 0,
    };
    const eligible =
      (!courseRequirement || course.attended >= courseRequirement.minimumAttendance) &&
      (!mezmurRequirement || mezmur.attended >= mezmurRequirement.minimumAttendance) &&
      !unsettledObligations.has(studentId);

    decisions.push(prisma.dutyEligibilityDecision.upsert({
      where: { dutyId_studentId: { dutyId, studentId } },
      update: {
        courseAttendedCount: course.attended,
        coursePresentCount: course.present,
        courseLateCount: course.late,
        courseExcusedCount: course.excused,
        courseAbsentCount: course.absent,
        mezmurAttendedCount: mezmur.attended,
        mezmurPresentCount: mezmur.present,
        mezmurLateCount: mezmur.late,
        mezmurExcusedCount: mezmur.excused,
        mezmurAbsentCount: mezmur.absent,
        paymentEligible: !unsettledObligations.has(studentId),
        unpaidObligationCount: unsettledObligations.get(studentId) ?? 0,
        eligible,
        decidedAt: new Date(),
      },
      create: {
        dutyId,
        studentId,
        courseAttendedCount: course.attended,
        coursePresentCount: course.present,
        courseLateCount: course.late,
        courseExcusedCount: course.excused,
        courseAbsentCount: course.absent,
        mezmurAttendedCount: mezmur.attended,
        mezmurPresentCount: mezmur.present,
        mezmurLateCount: mezmur.late,
        mezmurExcusedCount: mezmur.excused,
        mezmurAbsentCount: mezmur.absent,
        paymentEligible: !unsettledObligations.has(studentId),
        unpaidObligationCount: unsettledObligations.get(studentId) ?? 0,
        eligible,
      },
    }));
  }
  await prisma.$transaction(decisions);
  return prisma.dutyEligibilityDecision.findMany({
    where: { dutyId },
    include: { student: { include: { user: true } } },
    orderBy: { eligible: "desc" },
  });
}

export async function excludeStudent(
  dutyId: string,
  studentId: string,
  actorId: string,
  category: "HEALTH" | "BEHAVIOR",
  reason: string,
) {
  const decision = await prisma.dutyEligibilityDecision.findUnique({
    where: { dutyId_studentId: { dutyId, studentId } },
  });
  if (!decision) throw new NotFoundError("Student eligibility decision not found.");
  return prisma.dutyEligibilityDecision.update({
    where: { dutyId_studentId: { dutyId, studentId } },
    data: {
      excludedByAdmin: true,
      exclusionCategory: category,
      exclusionReason: reason,
      excludedById: actorId,
      decidedAt: new Date(),
    },
  });
}

export async function assignStudents(
  dutyId: string,
  actorId: string,
  studentIds: string[],
  mezmurIds: number[] = [],
  allowDuplicate = false,
) {
  const duty = await prisma.duty.findUnique({ where: { id: dutyId } });
  if (!duty) throw new NotFoundError("Duty not found.");
  if (duty.status === DutyStatus.CANCELLED) throw new ConflictError("A cancelled duty cannot receive assignments.");

  if (duty.capacity !== null) {
    const assignedCount = await prisma.dutyAssignment.count({
      where: { dutyId, status: DutyAssignmentStatus.ASSIGNED },
    });
    if (assignedCount + studentIds.length > duty.capacity) {
      throw new ConflictError("Duty capacity would be exceeded.");
    }
  }

  const duplicates = await prisma.dutyAssignment.findMany({
    where: {
      dutyId,
      studentId: { in: studentIds },
    },
    select: { studentId: true },
  });
  if (duplicates.length > 0 && !allowDuplicate) {
    throw new ConflictError("One or more students are already assigned to this duty.");
  }

  const crossDutyDuplicates = allowDuplicate
    ? []
    : await prisma.dutyAssignment.findMany({
        where: {
          studentId: { in: studentIds },
          status: DutyAssignmentStatus.ASSIGNED,
          duty: { dutyDate: duty.dutyDate },
        },
        select: { studentId: true },
      });
  if (crossDutyDuplicates.length > 0 && !allowDuplicate) {
    throw new ConflictError("One or more students already have a duty on this date.");
  }

  for (const studentId of studentIds) {
    const decision = await prisma.dutyEligibilityDecision.findUnique({
      where: { dutyId_studentId: { dutyId, studentId } },
    });
    if (!decision?.eligible || decision.excludedByAdmin) {
      throw new BadRequestError("Only eligible, non-excluded students can be assigned.");
    }
  }

  if (mezmurIds.length > 0) {
    const count = await prisma.mezmur.count({
      where: { id: { in: mezmurIds }, status: "PUBLISHED" },
    });
    if (count !== mezmurIds.length) {
      throw new BadRequestError("One or more Mezmurs are not published.");
    }
  }

  const result = await prisma.$transaction(async (tx) => {
    await refreshObligationsInTransaction(tx, studentIds, new Date());
    const outstanding = await tx.monthlyObligation.count({
      where: {
        studentId: { in: studentIds },
        status: {
          in: [ObligationStatus.OPEN, ObligationStatus.PARTIALLY_PAID],
        },
      },
    });
    if (outstanding > 0) {
      throw new BadRequestError(
        "Students with unpaid monthly obligations cannot be assigned to this duty.",
      );
    }

    const assignments = [];
    for (const studentId of studentIds) {
      const assignment = await tx.dutyAssignment.upsert({
        where: { dutyId_studentId: { dutyId, studentId } },
        update: { status: DutyAssignmentStatus.ASSIGNED, assignedById: actorId, assignedAt: new Date() },
        create: { dutyId, studentId, status: DutyAssignmentStatus.ASSIGNED, assignedById: actorId },
      });
      assignments.push(assignment);
    }
    for (const mezmurId of mezmurIds) {
      await tx.dutyMezmurAssignment.upsert({
        where: { dutyId_mezmurId: { dutyId, mezmurId } },
        update: { assignedById: actorId, assignedAt: new Date() },
        create: { dutyId, mezmurId, assignedById: actorId },
      });
    }
    await tx.duty.update({
      where: { id: dutyId },
      data: { status: DutyStatus.ASSIGNED },
    });
    await tx.auditLog.create({
      data: {
        actorUserId: actorId,
        action: "DUTY_STUDENTS_ASSIGNED",
        entityType: "Duty",
        entityId: dutyId,
        metadata: { studentIds, mezmurIds },
      },
    });
    return assignments;
  });

  await sendDutyPush(duty.title, dutyId, studentIds);
  return result;
}

async function sendDutyPush(title: string, dutyId: string, studentIds: string[]) {
  try {
    const users = await prisma.user.findMany({
      where: {
        status: UserStatus.ACTIVE,
        expoPushToken: { not: null },
        student: { is: { id: { in: studentIds } } },
      },
      select: { expoPushToken: true },
    });
    const tokens = [...new Set(users.map((user) => user.expoPushToken).filter((token): token is string => !!token))];
    if (tokens.length === 0) return;
    await fetch("https://exp.host/--/api/v2/push/send", {
      method: "POST",
      headers: { Accept: "application/json", "Content-Type": "application/json" },
      body: JSON.stringify(tokens.map((to) => ({
        to,
        title: "New duty assigned",
        body: title,
        sound: "default",
        data: { dutyId },
      }))),
    });
  } catch (error) {
    Logger.error(`Duty ${dutyId} push failed`, error);
  }
}
