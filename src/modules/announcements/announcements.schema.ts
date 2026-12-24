import { z } from "zod";
import {
  AnnouncementAudience,
  ContentStatus,
} from "../../generated/prisma/enums.js";

const title = z.string().trim().min(1).max(200);
const body = z.string().trim().min(1).max(20_000);
const classIds = z.preprocess(
  (value) => {
    if (typeof value !== "string") return value;
    try {
      return JSON.parse(value);
    } catch {
      return value;
    }
  },
  z
    .array(z.coerce.number().int().positive())
    .max(100)
    .refine((ids) => new Set(ids).size === ids.length, {
      message: "Class IDs must be unique.",
    }),
);
export const CreateAnnouncementSchema = z
  .object({
    title,
    body,
    audience: z.enum(AnnouncementAudience),
    targetClassIds: classIds.default([]),
  })
  .strict()
  .superRefine((data, context) => {
    if (
      data.audience === AnnouncementAudience.SPECIFIC_CLASSES &&
      data.targetClassIds.length === 0
    ) {
      context.addIssue({
        code: "custom",
        path: ["targetClassIds"],
        message: "Choose at least one class for this audience.",
      });
    }

    if (
      data.audience !== AnnouncementAudience.SPECIFIC_CLASSES &&
      data.targetClassIds.length > 0
    ) {
      context.addIssue({
        code: "custom",
        path: ["targetClassIds"],
        message: "Class IDs are only allowed for SPECIFIC_CLASSES.",
      });
    }
  });

export const UpdateAnnouncementSchema = z
  .object({
    title: title.optional(),
    body: body.optional(),
    audience: z.enum(AnnouncementAudience).optional(),
    targetClassIds: classIds.optional(),
  })
  .strict();

export const ListAnnouncementsQuerySchema = z
  .object({
    status: z.enum(ContentStatus).optional(),
    audience: z.enum(AnnouncementAudience).optional(),
    search: z.string().trim().min(1).max(120).optional(),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
  })
  .strict();

export const AnnouncementIdSchema = z.coerce.number().int().positive();
export const AnnouncementImageIdSchema = z.coerce.number().int().positive();