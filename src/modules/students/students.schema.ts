import { z } from "zod";
import { MembershipStatus } from "../../generated/prisma/enums.js";

export const StudentIdSchema = z.uuid();

export const UpdateStudentMembershipSchema = z
  .object({
    membershipStatus: z.enum(MembershipStatus),
  })
  .strict();