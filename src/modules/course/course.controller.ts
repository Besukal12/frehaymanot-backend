import type { Request, Response } from "express";
import { z } from "zod";
import { prisma } from "../../config/prisma.js";
import {
  BadRequestError,
  ConflictError,
  NotFoundError,
  UnauthorizedError,
} from "../../core/CustomError.js";
import { Prisma } from "../../generated/prisma/client.js";
import {
  ClassType,
  EnrollmentStatus,
  SeasonStatus,
} from "../../generated/prisma/enums.js";
import { validationError } from "../auth/auth.service.js";
import {
  ClassIdSchema,
  CourseEnrollmentIdSchema,
  CourseSeasonIdSchema,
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

function parse<T>(schema: z.ZodType<T>, input: unknown): T {
  const parsed = schema.safeParse(input);
  if (!parsed.success) throw validationError(parsed.error.issues);
  return parsed.data;
}

function getActorId(req: Request): string {
  if (!req.auth) throw new UnauthorizedError("Authentication required.");
  return req.auth.userId;
}

function asDate(value: string | undefined, fallback = new Date()): Date {
  return value === undefined ? fallback : new Date(value);
}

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

function classId(req: Request): number {
  return parse(ClassIdSchema, req.params.classId);
}

function seasonId(req: Request): number {
  return parse(CourseSeasonIdSchema, req.params.seasonId);
}

function enrollmentId(req: Request): string {
  return parse(CourseEnrollmentIdSchema, req.params.enrollmentId);
}

function studentId(req: Request): string {
  return parse(z.uuid(), req.params.studentId);
}

async function assertNoActiveEnrollment(
  tx: Prisma.TransactionClient,
  studentIdValue: string,
  track: ClassType,
  exceptId?: string,
): Promise<void> {
  const active = await tx.classEnrollment.findFirst({
    where: {
      studentId: studentIdValue,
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
      gradeNumber: true,
      name: true,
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
    Date.UTC(
      value.getUTCFullYear(),
      value.getUTCMonth(),
      value.getUTCDate(),
    );
  const enrollmentDay = toDay(date);
  if (enrollmentDay < toDay(start) || enrollmentDay > toDay(end)) {
    throw new BadRequestError(
      "Enrollment start date must fall within the course season.",
    );
  }
}

export async function ListCourseClasses(_req: Request, res: Response) {
  const classes = await prisma.class.findMany({
    where: { type: ClassType.COURSE },
    orderBy: [{ gradeNumber: "asc" }, { name: "asc" }, { id: "asc" }],
    select: classSelect,
  });
  return res.status(200).json({ message: "Course classes listed.", classes });
}

export async function ListMezmurClasses(_req: Request, res: Response) {
  const classes = await prisma.class.findMany({
    where: { type: ClassType.MEZMUR },
    orderBy: [{ minAge: "asc" }, { name: "asc" }, { id: "asc" }],
    select: classSelect,
  });
  return res.status(200).json({ message: "Mezmur classes listed.", classes });
}

async function createClass(
  req: Request,
  res: Response,
  expectedType: ClassType,
) {
  const data = parse(CreateClassSchema, req.body);
  if (data.type !== expectedType) {
    throw new BadRequestError(
      `This endpoint only creates ${expectedType.toLowerCase()} classes.`,
    );
  }
  const created =
    data.type === ClassType.COURSE
      ? await prisma.class.create({
          data: {
            type: data.type,
            name: data.name,
            gradeNumber: data.gradeNumber,
          },
          select: classSelect,
        })
      : await prisma.class.create({
          data: {
            type: data.type,
            name: data.name,
            minAge: data.minAge,
            maxAge: data.maxAge,
          },
          select: classSelect,
        });
  return res
    .status(201)
    .json({ message: "Class created successfully.", class: created });
}

export async function CreateCourseClass(req: Request, res: Response) {
  return createClass(req, res, ClassType.COURSE);
}

export async function CreateMezmurClass(req: Request, res: Response) {
  return createClass(req, res, ClassType.MEZMUR);
}

export async function GetCourseClass(req: Request, res: Response) {
  const id = classId(req);
  const found = await prisma.class.findFirst({
    where: { id, type: ClassType.COURSE },
    select: classSelect,
  });
  if (!found) throw new NotFoundError("Course class not found.");
  return res.status(200).json({ message: "Course class retrieved.", class: found });
}

export async function GetMezmurClass(req: Request, res: Response) {
  const id = classId(req);
  const found = await prisma.class.findFirst({
    where: { id, type: ClassType.MEZMUR },
    select: classSelect,
  });
  if (!found) throw new NotFoundError("Mezmur class not found.");
  return res.status(200).json({ message: "Mezmur class retrieved.", class: found });
}

export async function UpdateCourseClass(req: Request, res: Response) {
  const id = classId(req);
  const data = parse(UpdateCourseClassSchema, req.body);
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
  if (data.isActive === false && found.isActive) {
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

  const updated = await prisma.class.update({
    where: { id },
    data,
    select: classSelect,
  });
  return res
    .status(200)
    .json({ message: "Course class updated successfully.", class: updated });
}

export async function UpdateMezmurClass(req: Request, res: Response) {
  const id = classId(req);
  const data = parse(UpdateMezmurClassSchema, req.body);
  const found = await prisma.class.findFirst({
    where: { id, type: ClassType.MEZMUR },
    select: {
      id: true,
      minAge: true,
      maxAge: true,
      isActive: true,
    },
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
  if (data.isActive === false && found.isActive) {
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

  const updated = await prisma.class.update({
    where: { id },
    data,
    select: classSelect,
  });
  return res
    .status(200)
    .json({ message: "Mezmur class updated successfully.", class: updated });
}

export async function ListCourseSeasons(_req: Request, res: Response) {
  const seasons = await prisma.courseSeason.findMany({
    orderBy: [{ ethiopianStartYear: "desc" }, { id: "desc" }],
    select: seasonSelect,
  });
  return res.status(200).json({ message: "Course seasons listed.", seasons });
}

export async function CreateCourseSeason(req: Request, res: Response) {
  const data = parse(CreateCourseSeasonSchema, req.body);
  if (data.status === SeasonStatus.ACTIVE) {
    const active = await prisma.courseSeason.findFirst({
      where: { status: SeasonStatus.ACTIVE },
      select: { id: true },
    });
    if (active) throw new ConflictError("An active course season already exists.");
  }
  const season = await prisma.courseSeason.create({
    data: {
      ...data,
      startDate: new Date(`${data.startDate}T00:00:00.000Z`),
      endDate: new Date(`${data.endDate}T00:00:00.000Z`),
    },
    select: seasonSelect,
  });
  return res
    .status(201)
    .json({ message: "Course season created successfully.", season });
}

export async function GetCourseSeason(req: Request, res: Response) {
  const id = seasonId(req);
  const season = await prisma.courseSeason.findUnique({
    where: { id },
    select: seasonSelect,
  });
  if (!season) throw new NotFoundError("Course season not found.");
  return res.status(200).json({ message: "Course season retrieved.", season });
}

export async function UpdateCourseSeason(req: Request, res: Response) {
  const id = seasonId(req);
  const data = parse(UpdateCourseSeasonSchema, req.body);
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
      where: {
        courseSeasonId: id,
        status: EnrollmentStatus.ACTIVE,
      },
      select: { id: true },
    });
    if (activeEnrollment) {
      throw new ConflictError(
        "End or transfer active course enrollments before completing this season.",
      );
    }
  }

  const updated = await prisma.courseSeason.update({
    where: { id },
    data: {
      ...data,
      ...(data.startDate ? { startDate } : {}),
      ...(data.endDate ? { endDate } : {}),
    },
    select: seasonSelect,
  });
  return res
    .status(200)
    .json({ message: "Course season updated successfully.", season: updated });
}

export async function ListStudentCourseEnrollments(
  req: Request,
  res: Response,
) {
  const id = studentId(req);
  const student = await prisma.student.findUnique({
    where: { id },
    select: { id: true },
  });
  if (!student) throw new NotFoundError("Student not found.");
  const enrollments = await prisma.classEnrollment.findMany({
    where: { studentId: id, track: ClassType.COURSE },
    orderBy: [{ startsAt: "desc" }, { id: "desc" }],
    select: enrollmentSelect,
  });
  return res
    .status(200)
    .json({ message: "Course enrollments listed.", enrollments });
}

export async function ListStudentMezmurEnrollments(
  req: Request,
  res: Response,
) {
  const id = studentId(req);
  const student = await prisma.student.findUnique({
    where: { id },
    select: { id: true },
  });
  if (!student) throw new NotFoundError("Student not found.");
  const enrollments = await prisma.classEnrollment.findMany({
    where: { studentId: id, track: ClassType.MEZMUR },
    orderBy: [{ startsAt: "desc" }, { id: "desc" }],
    select: enrollmentSelect,
  });
  return res
    .status(200)
    .json({ message: "Mezmur enrollments listed.", enrollments });
}

export async function CreateCourseEnrollment(req: Request, res: Response) {
  const data = parse(CreateCourseEnrollmentSchema, req.body);
  const studentIdValue = studentId(req);
  const actorId = getActorId(req);
  const startsAt = asDate(data.startsAt);

  const created = await serializable(async (tx) => {
    const student = await tx.student.findUnique({
      where: { id: studentIdValue },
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
    await assertNoActiveEnrollment(
      tx,
      studentIdValue,
      ClassType.COURSE,
    );

    return tx.classEnrollment.create({
      data: {
        studentId: studentIdValue,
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
  return res
    .status(201)
    .json({ message: "Course enrollment created successfully.", enrollment: created });
}

export async function CreateMezmurEnrollment(req: Request, res: Response) {
  const data = parse(CreateMezmurEnrollmentSchema, req.body);
  const studentIdValue = studentId(req);
  const actorId = getActorId(req);
  const startsAt = asDate(data.startsAt);

  const created = await serializable(async (tx) => {
    const student = await tx.student.findUnique({
      where: { id: studentIdValue },
      select: { id: true, dateOfBirth: true },
    });
    if (!student) throw new NotFoundError("Student not found.");

    const mezmurClass = await getActiveClass(
      tx,
      data.classId,
      ClassType.MEZMUR,
    );
    assertMezmurAgeGroup(ageOnDate(student.dateOfBirth, startsAt), mezmurClass);
    await assertNoActiveEnrollment(tx, studentIdValue, ClassType.MEZMUR);

    return tx.classEnrollment.create({
      data: {
        studentId: studentIdValue,
        classId: data.classId,
        track: ClassType.MEZMUR,
        attendanceNumber: data.attendanceNumber,
        assignedById: actorId,
        startsAt,
      },
      select: enrollmentSelect,
    });
  });
  return res
    .status(201)
    .json({ message: "Mezmur enrollment created successfully.", enrollment: created });
}

async function changeEnrollment(
  req: Request,
  res: Response,
  track: ClassType,
  bodySchema: typeof UpdateCourseEnrollmentSchema,
) {
  const id = enrollmentId(req);
  const data = parse(bodySchema, req.body);
  const actorId = getActorId(req);

  const updated = await serializable(async (tx) => {
    const current = await tx.classEnrollment.findUnique({
      where: { id },
      select: {
        id: true,
        studentId: true,
        classId: true,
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

    const effectiveAt = asDate(data.effectiveAt);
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

  return res.status(200).json({
    message:
      data.action === "END"
        ? "Enrollment ended successfully."
        : "Enrollment transferred successfully.",
    enrollment: updated,
  });
}

export async function UpdateCourseEnrollment(req: Request, res: Response) {
  return changeEnrollment(req, res, ClassType.COURSE, UpdateCourseEnrollmentSchema);
}

export async function UpdateMezmurEnrollment(req: Request, res: Response) {
  return changeEnrollment(req, res, ClassType.MEZMUR, UpdateMezmurEnrollmentSchema);
}
