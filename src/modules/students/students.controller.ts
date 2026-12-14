import { Request, Response } from "express";
import { prisma } from "../../config/prisma.js";
import { AppError } from "../../core/AppError.js";
import { InternalError, NotFoundError } from "../../core/CustomError.js";
import { validationError } from "../auth/auth.service.js";
import {
  StudentProfileSchema,
  UpdateStudentProfileSchema,
} from "../auth/auth.schema.js";
import {
  UpdateStudentAddressSchema,
  StudentIdSchema,
  UpdateStudentMembershipSchema,
} from "./students.schema.js";
import { Prisma } from "../../generated/prisma/client.js";

const studentDetailsSelect = {
  id: true,
  userId: true,
  fullName: true,
  dateOfBirth: true,
  profileImageUrl: true,
  guardianPhone: true,
  woreda: true,
  area: true,
  currentStatus: true,
  attendedPreviousSchool: true,
  previousSchoolName: true,
  evidenceImageUrl: true,
  membershipStatus: true,
  registrationDate: true,
  createdAt: true,
  updatedAt: true,
  user: {
    select: {
      username: true,
      phone: true,
      gender: true,
      status: true,
    },
  },
} as const;

export async function ListAllStudents(req: Request, res: Response) {
  try {
    const students = await prisma.student.findMany({
      orderBy: [{ fullName: "asc" }, { id: "asc" }],
      select: studentDetailsSelect,
    });
    res.status(200).json({
      message: "Students listed successfully.",
      students,
    });
  } catch (error) {
    if (error instanceof AppError) {
      throw error;
    }
    throw new InternalError("Internal server error.");
  }
}

export async function GetStudentDetail(req: Request, res: Response) {
  try {
    const parsedId = StudentIdSchema.safeParse(req.params.studentId);

    if (!parsedId.success) {
      throw validationError(parsedId.error.issues);
    }

    const student = await prisma.student.findUnique({
      where: { id: parsedId.data },
      select: studentDetailsSelect,
    });

    if (!student) {
      throw new NotFoundError("Student not found.");
    }

    return res.status(200).json({
      message: "Student details retrieved successfully.",
      student,
    });
  } catch (error) {
    if (error instanceof AppError) {
      throw error;
    }
    throw new InternalError("Internal server error.");
  }
}

export async function UpdateStudentDetail(req: Request, res: Response) {
  try {
    const parsedId = StudentIdSchema.safeParse(req.params.studentId);

    if (!parsedId.success) {
      throw validationError(parsedId.error.issues);
    }

    if (!req.departmentAccess) {
      const parsedAddress = UpdateStudentAddressSchema.safeParse(req.body);

      if (!parsedAddress.success) {
        throw validationError(parsedAddress.error.issues);
      }

      const student = await prisma.student.update({
        where: { id: parsedId.data },
        data: parsedAddress.data,
        select: studentDetailsSelect,
      });

      return res.status(200).json({
        message: "Student address updated successfully.",
        student,
      });
    }

    const parsedBody = UpdateStudentProfileSchema.safeParse(req.body);

    if (!parsedBody.success) {
      throw validationError(parsedBody.error.issues);
    }

    const existing = await prisma.student.findUnique({
      where: { id: parsedId.data },
      select: {
        fullName: true,
        dateOfBirth: true,
        guardianPhone: true,
        woreda: true,
        area: true,
        currentStatus: true,
        attendedPreviousSchool: true,
        previousSchoolName: true,
        evidenceImageUrl: true,
        evidenceStorageKey: true,
      },
    });

    if (!existing) {
      throw new NotFoundError("Student not found.");
    }

    const mergedProfile = {
      fullName: existing.fullName,
      dateOfBirth: existing.dateOfBirth.toISOString().slice(0, 10),
      guardianPhone: existing.guardianPhone,
      woreda: existing.woreda,
      area: existing.area,
      currentStatus: existing.currentStatus,
      attendedPreviousSchool: existing.attendedPreviousSchool,
      ...parsedBody.data,
      previousSchoolName:
        parsedBody.data.previousSchoolName === null
          ? undefined
          : parsedBody.data.previousSchoolName ??
            existing.previousSchoolName ??
            undefined,
      evidenceImageUrl:
        parsedBody.data.evidenceImageUrl === null
          ? undefined
          : parsedBody.data.evidenceImageUrl ??
            existing.evidenceImageUrl ??
            undefined,
      evidenceStorageKey:
        parsedBody.data.evidenceStorageKey === null
          ? undefined
          : parsedBody.data.evidenceStorageKey ??
            existing.evidenceStorageKey ??
            undefined,
    };

    const validatedProfile = StudentProfileSchema.safeParse(mergedProfile);

    if (!validatedProfile.success) {
      throw validationError(validatedProfile.error.issues);
    }

    const data = validatedProfile.data;
    const student = await prisma.student.update({
      where: { id: parsedId.data },
      data: {
        fullName: data.fullName,
        dateOfBirth: new Date(`${data.dateOfBirth}T00:00:00.000Z`),
        guardianPhone: data.guardianPhone ?? null,
        woreda: data.woreda,
        area: data.area,
        currentStatus: data.currentStatus,
        attendedPreviousSchool: data.attendedPreviousSchool,
        previousSchoolName: data.previousSchoolName ?? null,
        evidenceImageUrl: data.evidenceImageUrl ?? null,
        evidenceStorageKey: data.evidenceStorageKey ?? null,
      },
      select: studentDetailsSelect,
    });

    return res.status(200).json({
      message: "Student profile updated successfully.",
      student,
    });
  } catch (error) {
    if (error instanceof AppError) {
      throw error;
    }
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2025"
    ) {
      throw new NotFoundError("Student not found.");
    }
    throw new InternalError("Internal server error.");
  }
}

export async function UpdateStudentMembership(req: Request, res: Response) {
  try {
    const parsedId = StudentIdSchema.safeParse(req.params.studentId);

    if (!parsedId.success) {
      throw validationError(parsedId.error.issues);
    }

    const parsedBody = UpdateStudentMembershipSchema.safeParse(req.body);

    if (!parsedBody.success) {
      throw validationError(parsedBody.error.issues);
    }

    const student = await prisma.student.update({
      where: { id: parsedId.data },
      data: { membershipStatus: parsedBody.data.membershipStatus },
      select: {
        id: true,
        fullName: true,
        membershipStatus: true,
        updatedAt: true,
      },
    });

    return res.status(200).json({
      message: "Student membership status updated successfully.",
      student,
    });
  } catch (error) {
    if (error instanceof AppError) {
      throw error;
    }
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2025"
    ) {
      throw new NotFoundError("Student not found.");
    }
    throw new InternalError("Internal server error.");
  }
}