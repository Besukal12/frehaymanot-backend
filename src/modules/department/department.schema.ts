import { z } from "zod";
import {
  DepartmentRole,
  DepartmentType,
} from "../../generated/prisma/enums.js";

export const department = z
  .object({
    name: z.string().trim().min(2).max(120),
    type: z.enum(DepartmentType),
  })
  .strict();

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
