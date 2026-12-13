import { z } from "zod";
import {
  DepartmentRole,
  DepartmentType,
  Gender,
} from "../../generated/prisma/enums.js";
import { PhoneSchema, UsernameSchema } from "../../lib/validation.js";

export const department = z
  .object({
    name: z.string().trim().min(2).max(120),
    type: z.enum(DepartmentType),
  })
  .strict();

export const UpdateDepartmentSchema = department
  .partial()
  .refine((data) => Object.values(data).some((value) => value !== undefined), {
    message: "Provide at least one department field to update.",
  });

const departmentRole = z
  .object({
    userId: z.uuid(),
    departmentId: z.number().int().positive(),
  })
  .strict();

export const CreateDepartmentAdminSchema = departmentRole.extend({
  role: z.literal(DepartmentRole.ADMIN),
});

export const CreateDepartmentStaffSchema = departmentRole.extend({
  role: z.literal(DepartmentRole.STAFF),
});

export const DepartmentRoleUserIdSchema = z.uuid();

export const UpdateDepartmentRoleSchema = z
  .object({
    departmentId: z.number().int().positive(),
  })
  .strict();

export const UpdateStaffSchema = z
  .object({
    username: UsernameSchema.optional(),
    phone: PhoneSchema.optional(),
    gender: z.enum(Gender).optional(),
    departmentId: z.number().int().positive().optional(),
  })
  .strict()
  .refine((data) => Object.values(data).some((value) => value !== undefined), {
    message: "Provide at least one field to update.",
  });
