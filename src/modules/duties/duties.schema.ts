import { z } from "zod";

export const EthiopianDateSchema = z.object({
  year: z.number().int().min(1),
  month: z.number().int().min(1).max(13),
  day: z.number().int().min(1).max(30),
});

export const AttendanceRequirementSchema = z.object({
  classIds: z.array(z.number().int().positive()).min(1),
  startDate: EthiopianDateSchema,
  endDate: EthiopianDateSchema,
  minimumAttendance: z.number().int().min(1),
});

export const CreateDutySchema = z.object({
  title: z.string().trim().min(1).max(200),
  type: z.enum([
    "MARRIAGE",
    "NIGHT",
    "MORNING",
    "ADDITIONAL",
    "OTHER_CHURCH",
  ]),
  dutyDate: EthiopianDateSchema,
  course: AttendanceRequirementSchema.optional(),
  mezmur: AttendanceRequirementSchema.optional(),
  capacity: z.number().int().positive().optional(),
});

export const ExcludeDutyStudentSchema = z.object({
  category: z.enum(["HEALTH", "BEHAVIOR"]),
  reason: z.string().trim().min(3).max(1000),
});

export const AssignDutyStudentsSchema = z.object({
  studentIds: z.array(z.string().uuid()).min(1),
  mezmurIds: z.array(z.number().int().positive()).optional(),
  allowDuplicate: z.boolean().optional().default(false),
});
