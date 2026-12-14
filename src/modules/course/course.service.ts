import { prisma } from "../../config/prisma.js";
import {
  BadRequestError,
  ConflictError,
  NotFoundError,
} from "../../core/CustomError.js";
import { Prisma } from "../../generated/prisma/client.js";
import {
  ClassType,
  EnrollmentStatus,
  SeasonStatus,
} from "../../generated/prisma/enums.js";
import type {
  CreateClassSchema,
  CreateCourseEnrollmentSchema,
  CreateCourseSeasonSchema,
  CreateMezmurEnrollmentSchema,
  UpdateCourseClassSchema,
  UpdateCourseEnrollmentSchema,
  UpdateCourseSeasonSchema,
  UpdateMezmurClassSchema,
  UpdateMezmurEnrollmentSchema,
} from "./course.schema.js";
import { z } from "zod";

type CreateClassData = z.infer<typeof CreateClassSchema>;
type UpdateCourseClassData = z.infer<typeof UpdateCourseClassSchema>;
type UpdateMezmurClassData = z.infer<typeof UpdateMezmurClassSchema>;
type CreateCourseSeasonData = z.infer<typeof CreateCourseSeasonSchema>;
type UpdateCourseSeasonData = z.infer<typeof UpdateCourseSeasonSchema>;
type CreateCourseEnrollmentData = z.infer<
  typeof CreateCourseEnrollmentSchema
>;
type CreateMezmurEnrollmentData = z.infer<
  typeof CreateMezmurEnrollmentSchema
>;
type UpdateEnrollmentData =
  | z.infer<typeof UpdateCourseEnrollmentSchema>
  | z.infer<typeof UpdateMezmurEnrollmentSchema>;

const classSelect = {
  id: true,
  name: true,
  type: true,
  gradeNumber: true,
  minAge: true,
  maxAge: true,
  isActive: true,
  createdAt: true,
  updatedAt: true,
  _count: { select: { enrollments: true } },
} as const;

const seasonSelect = {
  id: true,
  name: true,
  ethiopianStartYear: true,
  startDate: true,
  endDate: true,
  status: true,
  createdAt: true,
  updatedAt: true,
} as const;

const enrollmentSelect = {
  id: true,
  studentId: true,
  classId: true,
  courseSeasonId: true,
  track: true,
  attendanceNumber: true,
  status: true,
  startsAt: true,
  endsAt: true,
  class: {
    select: {
      id: true,
      name: true,
      type: true,
      gradeNumber: true,
      minAge: true,
      maxAge: true,
    },
  },
  courseSeason: {
    select: {
      id: true,
      name: true,
      ethiopianStartYear: true,
      status: true,
    },
  },
  student: { select: { id: true, fullName: true } },
  assignedBy: { select: { id: true, username: true } },
} as const;

async function serializable<T>(
  operation: (tx: Prisma.TransactionClient) => Promise<T>,
): Promise<T> {
  try {
    return await prisma.$transaction(operation, {
      isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
    });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2034"
    ) {
      throw new ConflictError(
        "Another enrollment change happened at the same time. Please retry.",
      );
    }
    throw error;
  }
}

async function assertNoActiveEnrollment(
  tx: Prisma.TransactionClient,
  studentId: string,
  track: ClassType,
  exceptId?: string,
): Promise<void> {
  const active = await tx.classEnrollment.findFirst({
    where: {
      studentId,
      track,
      status: EnrollmentStatus.ACTIVE,
      ...(exceptId ? { id: { not: exceptId } } : {}),
    },
    select: { id: true },
  });
  if (active) {
    throw new ConflictError(
      `The student already has an active ${track.toLowerCase()} enrollment.`,
    );
  }
}

async function getActiveClass(
  tx: Prisma.TransactionClient,
  id: number,
  type: ClassType,
) {
  const found = await tx.class.findUnique({
    where: { id },
    select: {
      id: true,
      type: true,
      isActive: true,
      minAge: true,
      maxAge: true,
    },
  });
  if (!found || found.type !== type) {
    throw new NotFoundError("Class not found.");
  }
  if (!found.isActive) throw new ConflictError("This class is inactive.");
  return found;
}

function ageOnDate(dateOfBirth: Date, date: Date): number {
  let age = date.getUTCFullYear() - dateOfBirth.getUTCFullYear();
  const birthdayHasPassed =
    date.getUTCMonth() > dateOfBirth.getUTCMonth() ||
    (date.getUTCMonth() === dateOfBirth.getUTCMonth() &&
      date.getUTCDate() >= dateOfBirth.getUTCDate());
  if (!birthdayHasPassed) age -= 1;
  return age;
}

function assertMezmurAgeGroup(
  age: number,
  classAge: { minAge: number | null; maxAge: number | null },
): void {
  if (
    classAge.minAge === null ||
    age < classAge.minAge ||
    (classAge.maxAge !== null && age > classAge.maxAge)
  ) {
    throw new BadRequestError(
      "The student does not fit this Mezmur class age group.",
    );
  }
}

function assertWithinSeason(date: Date, start: Date, end: Date): void {
  const toDay = (value: Date) =>
    Date.UTC(value.getUTCFullYear(), value.getUTCMonth(), value.getUTCDate());
  const enrollmentDay = toDay(date);
  if (enrollmentDay < toDay(start) || enrollmentDay > toDay(end)) {
    throw new BadRequestError(
      "Enrollment start date must fall within the course season.",
    );
  }
}

export async function listClasses(type: ClassType) {
  return prisma.class.findMany({
    where: { type },
    orderBy:
      type === ClassType.COURSE
        ? [{ gradeNumber: "asc" }, { name: "asc" }, { id: "asc" }]
        : [{ minAge: "asc" }, { name: "asc" }, { id: "asc" }],
    select: classSelect,
  });
}

export async function createClass(
  expectedType: ClassType,
  data: CreateClassData,
) {
  if (data.type !== expectedType) {
    throw new BadRequestError(
      `This endpoint only creates ${expectedType.toLowerCase()} classes.`,
    );
  }
  if (data.type === ClassType.COURSE) {
    return prisma.class.create({
      data: {
        type: data.type,
        name: data.name,
        gradeNumber: data.gradeNumber,
      },
      select: classSelect,
    });
  }
  return prisma.class.create({
    data: {
      type: data.type,
      name: data.name,
      minAge: data.minAge,
      maxAge: data.maxAge,
    },
    select: classSelect,
  });
}

export async function getClass(id: number, type: ClassType) {
  const found = await prisma.class.findFirst({
    where: { id, type },
    select: classSelect,
  });
  if (!found) {
    throw new NotFoundError(
      type === ClassType.COURSE ? "Course class not found." : "Mezmur class not found.",
    );
  }
  return found;
}

export async function updateCourseClass(
  id: number,
  data: UpdateCourseClassData,
) {
  const found = await prisma.class.findFirst({
    where: { id, type: ClassType.COURSE },
    select: { id: true, gradeNumber: true, isActive: true },
  });
  if (!found) throw new NotFoundError("Course class not found.");

  if (data.gradeNumber !== undefined && data.gradeNumber !== found.gradeNumber) {
    const hasHistory = await prisma.classEnrollment.findFirst({
      where: { classId: id },
      select: { id: true },
    });
    if (hasHistory) {
      throw new ConflictError(
        "A class grade cannot change after it has enrollment history.",
      );
    }
  }
  await assertClassCanBeDeactivated(id, data.isActive, found.isActive);
  return prisma.class.update({ where: { id }, data, select: classSelect });
}

export async function updateMezmurClass(
  id: number,
  data: UpdateMezmurClassData,
) {
  const found = await prisma.class.findFirst({
    where: { id, type: ClassType.MEZMUR },
    select: { id: true, minAge: true, maxAge: true, isActive: true },
  });
  if (!found) throw new NotFoundError("Mezmur class not found.");

  if (
    data.minAge !== undefined &&
    (data.minAge !== found.minAge || data.maxAge !== found.maxAge)
  ) {
    const hasHistory = await prisma.classEnrollment.findFirst({
      where: { classId: id },
      select: { id: true },
    });
    if (hasHistory) {
      throw new ConflictError(
        "A Mezmur age group cannot change after it has enrollment history.",
      );
    }
  }
  await assertClassCanBeDeactivated(id, data.isActive, found.isActive);
  return prisma.class.update({ where: { id }, data, select: classSelect });
}

async function assertClassCanBeDeactivated(
  id: number,
  isActive: boolean | undefined,
  wasActive: boolean,
): Promise<void> {
  if (isActive !== false || !wasActive) return;
  const hasActiveEnrollments = await prisma.classEnrollment.findFirst({
    where: { classId: id, status: EnrollmentStatus.ACTIVE },
    select: { id: true },
  });
  if (hasActiveEnrollments) {
    throw new ConflictError(
      "End or transfer active enrollments before deactivating this class.",
    );
  }
}

export async function listCourseSeasons() {
  return prisma.courseSeason.findMany({
    orderBy: [{ ethiopianStartYear: "desc" }, { id: "desc" }],
    select: seasonSelect,
  });
}

export async function createCourseSeason(data: CreateCourseSeasonData) {
  if (data.status === SeasonStatus.ACTIVE) {
    const active = await prisma.courseSeason.findFirst({
      where: { status: SeasonStatus.ACTIVE },
      select: { id: true },
    });
    if (active) throw new ConflictError("An active course season already exists.");
  }
  return prisma.courseSeason.create({
    data: {
      ...data,
      startDate: new Date(`${data.startDate}T00:00:00.000Z`),
      endDate: new Date(`${data.endDate}T00:00:00.000Z`),
    },
    select: seasonSelect,
  });
}

export async function getCourseSeason(id: number) {
  const season = await prisma.courseSeason.findUnique({
    where: { id },
    select: seasonSelect,
  });
  if (!season) throw new NotFoundError("Course season not found.");
  return season;
}

export async function updateCourseSeason(
  id: number,
  data: UpdateCourseSeasonData,
) {
  const current = await prisma.courseSeason.findUnique({
    where: { id },
    select: seasonSelect,
  });
  if (!current) throw new NotFoundError("Course season not found.");

  const startDate = data.startDate
    ? new Date(`${data.startDate}T00:00:00.000Z`)
    : current.startDate;
  const endDate = data.endDate
    ? new Date(`${data.endDate}T00:00:00.000Z`)
    : current.endDate;
  if (startDate > endDate) {
    throw new BadRequestError(
      "Season end date must be on or after its start date.",
    );
  }
  if (data.startDate !== undefined || data.endDate !== undefined) {
    const hasEnrollments = await prisma.classEnrollment.findFirst({
      where: { courseSeasonId: id },
      select: { id: true },
    });
    if (hasEnrollments) {
      throw new ConflictError(
        "Course season dates cannot change after enrollments have been recorded.",
      );
    }
  }
  if (data.status === SeasonStatus.ACTIVE) {
    const active = await prisma.courseSeason.findFirst({
      where: { status: SeasonStatus.ACTIVE, id: { not: id } },
      select: { id: true },
    });
    if (active) throw new ConflictError("An active course season already exists.");
  }
  if (data.status === SeasonStatus.COMPLETED) {
    const activeEnrollment = await prisma.classEnrollment.findFirst({
      where: { courseSeasonId: id, status: EnrollmentStatus.ACTIVE },
      select: { id: true },
    });
    if (activeEnrollment) {
      throw new ConflictError(
        "End or transfer active course enrollments before completing this season.",
      );
    }
  }

  return prisma.courseSeason.update({
    where: { id },
    data: {
      ...data,
      ...(data.startDate ? { startDate } : {}),
      ...(data.endDate ? { endDate } : {}),
    },
    select: seasonSelect,
  });
}

export async function listStudentEnrollments(
  studentId: string,
  track: ClassType,
) {
  const student = await prisma.student.findUnique({
    where: { id: studentId },
    select: { id: true },
  });
  if (!student) throw new NotFoundError("Student not found.");
  return prisma.classEnrollment.findMany({
    where: { studentId, track },
    orderBy: [{ startsAt: "desc" }, { id: "desc" }],
    select: enrollmentSelect,
  });
}

export async function createCourseEnrollment(
  studentId: string,
  actorId: string,
  data: CreateCourseEnrollmentData,
) {
  const startsAt = data.startsAt ? new Date(data.startsAt) : new Date();
  return serializable(async (tx) => {
    const student = await tx.student.findUnique({
      where: { id: studentId },
      select: { id: true },
    });
    if (!student) throw new NotFoundError("Student not found.");

    await getActiveClass(tx, data.classId, ClassType.COURSE);
    const season = await tx.courseSeason.findUnique({
      where: { id: data.courseSeasonId },
      select: { id: true, startDate: true, endDate: true, status: true },
    });
    if (!season) throw new NotFoundError("Course season not found.");
    if (season.status === SeasonStatus.COMPLETED) {
      throw new ConflictError("A completed course season cannot accept enrollments.");
    }
    assertWithinSeason(startsAt, season.startDate, season.endDate);
    await assertNoActiveEnrollment(tx, studentId, ClassType.COURSE);

    return tx.classEnrollment.create({
      data: {
        studentId,
        classId: data.classId,
        courseSeasonId: data.courseSeasonId,
        track: ClassType.COURSE,
        attendanceNumber: data.attendanceNumber,
        assignedById: actorId,
        startsAt,
      },
      select: enrollmentSelect,
    });
  });
}

export async function createMezmurEnrollment(
  studentId: string,
  actorId: string,
  data: CreateMezmurEnrollmentData,
) {
  const startsAt = data.startsAt ? new Date(data.startsAt) : new Date();
  return serializable(async (tx) => {
    const student = await tx.student.findUnique({
      where: { id: studentId },
      select: { id: true, dateOfBirth: true },
    });
    if (!student) throw new NotFoundError("Student not found.");

    const mezmurClass = await getActiveClass(
      tx,
      data.classId,
      ClassType.MEZMUR,
    );
    assertMezmurAgeGroup(ageOnDate(student.dateOfBirth, startsAt), mezmurClass);
    await assertNoActiveEnrollment(tx, studentId, ClassType.MEZMUR);

    return tx.classEnrollment.create({
      data: {
        studentId,
        classId: data.classId,
        track: ClassType.MEZMUR,
        attendanceNumber: data.attendanceNumber,
        assignedById: actorId,
        startsAt,
      },
      select: enrollmentSelect,
    });
  });
}

async function changeEnrollment(
  id: string,
  actorId: string,
  track: ClassType,
  data: UpdateEnrollmentData,
) {
  return serializable(async (tx) => {
    const current = await tx.classEnrollment.findUnique({
      where: { id },
      select: {
        id: true,
        studentId: true,
        courseSeasonId: true,
        track: true,
        status: true,
        startsAt: true,
      },
    });
    if (!current || current.track !== track) {
      throw new NotFoundError(`${track.toLowerCase()} enrollment not found.`);
    }
    if (current.status !== EnrollmentStatus.ACTIVE) {
      throw new ConflictError("Only active enrollments can be changed.");
    }

    const effectiveAt = data.effectiveAt
      ? new Date(data.effectiveAt)
      : new Date();
    if (effectiveAt <= current.startsAt) {
      throw new BadRequestError(
        "The enrollment end or transfer date must be after its start date.",
      );
    }
    if (data.action === "END") {
      return tx.classEnrollment.update({
        where: { id },
        data: { status: EnrollmentStatus.ENDED, endsAt: effectiveAt },
        select: enrollmentSelect,
      });
    }

    const targetClass = await getActiveClass(tx, data.classId, track);
    if (track === ClassType.COURSE) {
      if (current.courseSeasonId === null) {
        throw new ConflictError("Course enrollment has no course season.");
      }
      const season = await tx.courseSeason.findUnique({
        where: { id: current.courseSeasonId },
        select: { startDate: true, endDate: true, status: true },
      });
      if (!season) throw new NotFoundError("Course season not found.");
      if (season.status === SeasonStatus.COMPLETED) {
        throw new ConflictError("A completed course season cannot accept transfers.");
      }
      assertWithinSeason(effectiveAt, season.startDate, season.endDate);
    }

    await assertNoActiveEnrollment(tx, current.studentId, track, id);
    await tx.classEnrollment.update({
      where: { id },
      data: { status: EnrollmentStatus.TRANSFERRED, endsAt: effectiveAt },
    });
    return tx.classEnrollment.create({
      data: {
        studentId: current.studentId,
        classId: targetClass.id,
        courseSeasonId: current.courseSeasonId,
        track,
        attendanceNumber: data.attendanceNumber,
        assignedById: actorId,
        startsAt: effectiveAt,
      },
      select: enrollmentSelect,
    });
  });
}

export async function updateCourseEnrollment(
  id: string,
  actorId: string,
  data: z.infer<typeof UpdateCourseEnrollmentSchema>,
) {
  return changeEnrollment(id, actorId, ClassType.COURSE, data);
}

export async function updateMezmurEnrollment(
  id: string,
  actorId: string,
  data: z.infer<typeof UpdateMezmurEnrollmentSchema>,
) {
  return changeEnrollment(id, actorId, ClassType.MEZMUR, data);
}
