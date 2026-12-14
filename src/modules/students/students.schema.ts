import { z } from "zod";
import { MembershipStatus } from "../../generated/prisma/enums.js";

export const StudentIdSchema = z.uuid();

export const UpdateStudentMembershipSchema = z
  .object({
    membershipStatus: z.enum(MembershipStatus),
  })
  .strict();

export const UpdateStudentAddressSchema = z
  .object({
    woreda: z.string().trim().min(1).max(100).optional(),
    area: z.string().trim().min(1).max(100).optional(),
  })
  .strict()
  .refine((data) => Object.values(data).some((value) => value !== undefined), {
    message: "Provide at least one address field to update.",
  });