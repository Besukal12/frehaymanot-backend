import { z } from "zod";
import { ContentStatus } from "../../generated/prisma/enums.js";

const positiveId = z.number().int().positive();
const nonNegativeInteger = z.number().int().min(0);
const name = z.string().trim().min(2).max(120);
const title = z.string().trim().min(1).max(200);
const lyrics = z
  .string()
  .min(1)
  .max(100_000)
  .refine((value) => value.trim().length > 0, {
    message: "Lyrics cannot be empty.",
  });

const hasUpdate = (data: Record<string, unknown>) =>
  Object.values(data).some((value) => value !== undefined);

export const CreateMezmurCategorySchema = z
  .object({
    name,
    sortOrder: nonNegativeInteger.optional(),
    isActive: z.boolean().optional(),
  })
  .strict();

export const UpdateMezmurCategorySchema = z
  .object({
    name: name.optional(),
    sortOrder: nonNegativeInteger.optional(),
    isActive: z.boolean().optional(),
  })
  .strict()
  .refine(hasUpdate, {
    message: "Provide at least one category field to update.",
  });

export const CreateMezmurSubCategorySchema = z
  .object({
    categoryId: positiveId,
    name,
    imageUrl: z.string().url().max(2048).nullable().optional(),
    imageStorageId: z.string().trim().min(1).max(500).nullable().optional(),
    sortOrder: nonNegativeInteger.optional(),
    isActive: z.boolean().optional(),
  })
  .strict();

export const UpdateMezmurSubCategorySchema = z
  .object({
    categoryId: positiveId.optional(),
    name: name.optional(),
    imageUrl: z.string().url().max(2048).nullable().optional(),
    imageStorageId: z.string().trim().min(1).max(500).nullable().optional(),
    sortOrder: nonNegativeInteger.optional(),
    isActive: z.boolean().optional(),
  })
  .strict()
  .refine(hasUpdate, {
    message: "Provide at least one subcategory field to update.",
  });

export const CreateMezmurSchema = z
  .object({
    // In the current Prisma schema, Mezmur.categoryId references a subcategory.
    categoryId: positiveId,
    title,
    lyrics,
    status: z.enum(ContentStatus).optional(),
  })
  .strict();

export const UpdateMezmurSchema = z
  .object({
    categoryId: positiveId.optional(),
    title: title.optional(),
    lyrics: lyrics.optional(),
    status: z.enum(ContentStatus).optional(),
  })
  .strict()
  .refine(hasUpdate, {
    message: "Provide at least one mezmur field to update.",
  });

export const MezmurCategoryIdSchema = z.coerce.number().int().positive();
export const MezmurSubCategoryIdSchema = z.coerce.number().int().positive();
export const MezmurIdSchema = z.coerce.number().int().positive();

const pagination = {
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
};

export const ListMezmurCategoriesQuerySchema = z
  .object({
    isActive: z
      .enum(["true", "false"])
      .transform((value) => value === "true")
      .optional(),
    ...pagination,
  })
  .strict();

export const ListMezmurSubCategoriesQuerySchema = z
  .object({
    categoryId: z.coerce.number().int().positive().optional(),
    isActive: z
      .enum(["true", "false"])
      .transform((value) => value === "true")
      .optional(),
    ...pagination,
  })
  .strict();

export const ListMezmursQuerySchema = z
  .object({
    categoryId: z.coerce.number().int().positive().optional(),
    status: z.enum(ContentStatus).optional(),
    search: z.string().trim().min(1).max(120).optional(),
    ...pagination,
  })
  .strict();
