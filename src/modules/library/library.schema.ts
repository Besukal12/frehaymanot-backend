import { z } from "zod";
import { ContentStatus } from "../../generated/prisma/enums.js";

const name = z.string().trim().min(2).max(120);
const title = z.string().trim().min(1).max(200);
const description = z.string().trim().max(10_000).nullable().optional();
const positiveId = z.coerce.number().int().positive();
const hasUpdate = (data: Record<string, unknown>) =>
  Object.values(data).some((value) => value !== undefined);

const pagination = {
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
};

export const CreateLibraryCategorySchema = z
  .object({
    name,
    sortOrder: z.coerce.number().int().min(0).optional(),
    isActive: z.boolean().optional(),
  })
  .strict();

export const UpdateLibraryCategorySchema = z
  .object({
    name: name.optional(),
    sortOrder: z.coerce.number().int().min(0).optional(),
    isActive: z.boolean().optional(),
  })
  .strict()
  .refine(hasUpdate, {
    message: "Provide at least one category field to update.",
  });

export const CreateLibraryItemSchema = z
  .object({
    categoryId: positiveId,
    title,
    description,
    gradeNumber: z.coerce.number().int().min(1).max(12).nullable().optional(),
    status: z.enum(ContentStatus).optional(),
  })
  .strict();

export const UpdateLibraryItemSchema = z
  .object({
    categoryId: positiveId.optional(),
    title: title.optional(),
    description,
    gradeNumber: z.coerce.number().int().min(1).max(12).nullable().optional(),
    status: z.enum(ContentStatus).optional(),
  })
  .strict();

export const ListLibraryCategoriesQuerySchema = z
  .object({
    isActive: z
      .enum(["true", "false"])
      .transform((value) => value === "true")
      .optional(),
    ...pagination,
  })
  .strict();

export const ListLibraryItemsQuerySchema = z
  .object({
    categoryId: positiveId.optional(),
    gradeNumber: z.coerce.number().int().min(1).max(12).optional(),
    status: z.enum(ContentStatus).optional(),
    search: z.string().trim().min(1).max(120).optional(),
    ...pagination,
  })
  .strict();

export const LibraryCategoryIdSchema = z.coerce.number().int().positive();
export const LibraryItemIdSchema = z.coerce.number().int().positive();

