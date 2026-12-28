import { z } from "zod";
import { isValidEthiopianDate } from "../../lib/ethiopianCalendar.js";

export const EthiopianDateSchema = z
  .object({
    year: z.number().int().min(1),
    month: z.number().int().min(1).max(13),
    day: z.number().int().min(1).max(30),
  })
  .refine(isValidEthiopianDate, {
    message: "Invalid Ethiopian calendar date.",
  });

export const AttendanceRequirementSchema = z
  .object({
    classIds: z.array(z.number().int().positive()).min(1),
    startDate: EthiopianDateSchema,
    endDate: EthiopianDateSchema,
    minimumAttendance: z.number().int().min(1),
  })
  .refine(
    ({ startDate, endDate }) =>
      startDate.year < endDate.year ||
      (startDate.year === endDate.year &&
        (startDate.month < endDate.month ||
          (startDate.month === endDate.month &&
            startDate.day <= endDate.day))),
    {
      message: "Attendance range end date must not precede its start date.",
      path: ["endDate"],
    },
  );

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
}).refine((data) => Boolean(data.course || data.mezmur), {
  message: "At least one Course or Mezmur requirement is required.",
  path: ["course"],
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
