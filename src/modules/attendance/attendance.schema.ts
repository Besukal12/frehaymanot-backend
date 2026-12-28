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

export const CreateSessionSchema = z.object({
  classId: z.number().int().positive(),
  sessionDate: EthiopianDateSchema,
  title: z.string().trim().max(200).optional(),
  type: z.enum(["REGULAR", "ADDITIONAL"]),
  sessionStartTime: z.iso.datetime(),
  includeInCeremonyEligibility: z.boolean().optional().default(false),
});

export const UpdateSessionSchema = z.object({
  title: z.string().trim().max(200).nullable().optional(),
  sessionDate: EthiopianDateSchema.optional(),
  sessionStartTime: z.iso.datetime().optional(),
  includeInCeremonyEligibility: z.boolean().optional(),
  status: z.enum(["PLANNED", "OPEN", "CANCELLED"]).optional(),
});

export const SubmitQrAttendanceSchema = z.object({
  token: z.string().trim().min(16),
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
});

export const ManualAttendanceSchema = z.object({
  studentId: z.string().uuid(),
  status: z.enum(["PRESENT", "LATE", "ABSENT", "EXCUSED"]),
});

export const CorrectAttendanceSchema = z.object({
  status: z.enum(["PRESENT", "LATE", "ABSENT", "EXCUSED"]),
});

export const PermissionSchema = z
  .object({
    type: z.enum([
      "ONE_SESSION_ABSENCE",
      "ONE_SESSION_LATE",
      "RECURRING_LATE",
    ]),
    sessionId: z.string().uuid().optional(),
    classId: z.number().int().positive().optional(),
    validFrom: EthiopianDateSchema.optional(),
    validUntil: EthiopianDateSchema.optional(),
    note: z.string().trim().max(1000).nullable().optional(),
  })
  .superRefine((permission, context) => {
    if (
      permission.type !== "RECURRING_LATE" &&
      !permission.sessionId
    ) {
      context.addIssue({
        code: "custom",
        path: ["sessionId"],
        message: "sessionId is required for one-session permissions.",
      });
    }

    if (
      permission.type === "RECURRING_LATE" &&
      (!permission.classId || !permission.validFrom || !permission.validUntil)
    ) {
      context.addIssue({
        code: "custom",
        path: ["classId"],
        message: "Recurring late requires classId, validFrom and validUntil.",
      });
    }

    if (
      permission.validFrom &&
      permission.validUntil &&
      (permission.validUntil.year < permission.validFrom.year ||
        (permission.validUntil.year === permission.validFrom.year &&
          (permission.validUntil.month < permission.validFrom.month ||
            (permission.validUntil.month === permission.validFrom.month &&
              permission.validUntil.day < permission.validFrom.day))))
    ) {
      context.addIssue({
        code: "custom",
        path: ["validUntil"],
        message: "validUntil must not be before validFrom.",
      });
    }
  });
