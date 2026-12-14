import { z } from "zod";
import { ClassType, SeasonStatus } from "../../generated/prisma/enums.js";

const positiveId = z.number().int().positive();
const hasUpdate = (data: Record<string, unknown>) =>
  Object.values(data).some((value) => value !== undefined);

const courseClassName = z.string().trim().min(2).max(120);
const gradeNumber = z.number().int().min(1).max(12);

export const CreateCourseClassSchema = z
  .object({
    type: z.literal(ClassType.COURSE),
    name: courseClassName,
    gradeNumber,
  })
  .strict();

export const CreateMezmurClassSchema = z
  .object({
    type: z.literal(ClassType.MEZMUR),
    name: courseClassName,
    minAge: z.number().int().min(4).max(18),
    maxAge: z.number().int().min(7).max(17).nullable(),
  })
  .strict()
  .superRefine((data, ctx) => {
    const validAgeGroup =
      (data.minAge === 4 && data.maxAge === 7) ||
      (data.minAge === 8 && data.maxAge === 10) ||
      (data.minAge === 11 && data.maxAge === 14) ||
      (data.minAge === 15 && data.maxAge === 17) ||
      (data.minAge === 18 && data.maxAge === null);

    if (!validAgeGroup) {
      ctx.addIssue({
        code: "custom",
        path: ["minAge"],
        message:
          "Mezmur class ages must match 4-7, 8-10, 11-14, 15-17, or 18+.",
      });
    }
  });

export const CreateClassSchema = z.union([
  CreateCourseClassSchema,
  CreateMezmurClassSchema,
]);

export const UpdateCourseClassSchema = z
  .object({
    name: courseClassName.optional(),
    gradeNumber: gradeNumber.optional(),
    isActive: z.boolean().optional(),
  })
  .strict()
  .refine(hasUpdate, {
    message: "Provide at least one class field to update.",
  });

export const UpdateMezmurClassSchema = z
  .object({
    name: courseClassName.optional(),
    minAge: z.number().int().min(4).max(18).optional(),
    maxAge: z.number().int().min(7).max(17).nullable().optional(),
    isActive: z.boolean().optional(),
  })
  .strict()
  .superRefine((data, ctx) => {
    const updatesMinAge = data.minAge !== undefined;
    const updatesMaxAge = data.maxAge !== undefined;

    if (updatesMinAge !== updatesMaxAge) {
      ctx.addIssue({
        code: "custom",
        path: [updatesMinAge ? "maxAge" : "minAge"],
        message:
          "Update minAge and maxAge together to preserve a valid age group.",
      });
      return;
    }

    if (
      updatesMinAge &&
      !(
        (data.minAge === 4 && data.maxAge === 7) ||
        (data.minAge === 8 && data.maxAge === 10) ||
        (data.minAge === 11 && data.maxAge === 14) ||
        (data.minAge === 15 && data.maxAge === 17) ||
        (data.minAge === 18 && data.maxAge === null)
      )
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["minAge"],
        message:
          "Mezmur class ages must match 4-7, 8-10, 11-14, 15-17, or 18+.",
      });
    }
  })
  .refine(hasUpdate, {
    message: "Provide at least one class field to update.",
  });

const courseSeasonFields = {
  name: z.string().trim().min(2).max(120),
  ethiopianStartYear: positiveId,
  startDate: z.iso.date(),
  endDate: z.iso.date(),
};

export const CreateCourseSeasonSchema = z
  .object({
    ...courseSeasonFields,
    status: z.enum(SeasonStatus).optional(),
  })
  .strict()
  .refine((data) => data.startDate <= data.endDate, {
    path: ["endDate"],
    message: "Season end date must be on or after its start date.",
  });

export const UpdateCourseSeasonSchema = z
  .object({
    name: courseSeasonFields.name.optional(),
    ethiopianStartYear: courseSeasonFields.ethiopianStartYear.optional(),
    startDate: courseSeasonFields.startDate.optional(),
    endDate: courseSeasonFields.endDate.optional(),
    status: z.enum(SeasonStatus).optional(),
  })
  .strict()
  .refine(hasUpdate, {
    message: "Provide at least one season field to update.",
  });

export const CreateCourseEnrollmentSchema = z
  .object({
    classId: positiveId,
    courseSeasonId: positiveId,
    attendanceNumber: positiveId,
    startsAt: z.iso.datetime().optional(),
  })
  .strict();

export const CreateMezmurEnrollmentSchema = z
  .object({
    classId: positiveId,
    attendanceNumber: positiveId,
    startsAt: z.iso.datetime().optional(),
  })
  .strict();

const endEnrollment = z
  .object({
    action: z.literal("END"),
    effectiveAt: z.iso.datetime().optional(),
  })
  .strict();

const transferEnrollment = z
  .object({
    action: z.literal("TRANSFER"),
    classId: positiveId,
    attendanceNumber: positiveId,
    effectiveAt: z.iso.datetime().optional(),
  })
  .strict();

export const UpdateCourseEnrollmentSchema = z.discriminatedUnion("action", [
  endEnrollment,
  transferEnrollment,
]);

export const UpdateMezmurEnrollmentSchema = z.discriminatedUnion("action", [
  endEnrollment,
  transferEnrollment,
]);

export const ClassIdSchema = z.coerce.number().int().positive();
export const CourseSeasonIdSchema = z.coerce.number().int().positive();
export const CourseEnrollmentIdSchema = z.uuid();
