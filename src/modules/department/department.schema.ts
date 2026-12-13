import { z } from "zod";
import { DepartmentType } from "../../generated/prisma/enums.js";

export const department = z
  .object({
    name: z.string().trim().min(2).max(120),
    type: z.enum(DepartmentType),
  })
  .strict();
