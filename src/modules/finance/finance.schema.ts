import { z } from "zod";

export const GenerateObligationsSchema = z.object({
  year: z.number().int().min(1),
  month: z.number().int().min(1).max(12),
});

export const CreateMonthlyExemptionSchema = z.object({
  studentId: z.string().uuid(),
  year: z.number().int().min(1),
  month: z.number().int().min(1).max(12),
  reason: z.string().trim().min(3).max(1000),
});

export const ListMonthlyExemptionsSchema = z.object({
  studentId: z.string().uuid().optional(),
  year: z.coerce.number().int().min(1).optional(),
  month: z.coerce.number().int().min(1).max(12).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export const RecordPaymentSchema = z.object({
  studentId: z.string().uuid(),
  amount: z.string().regex(/^\d+(\.\d{1,2})?$/),
  paidAt: z.iso.datetime(),
  reference: z.string().trim().max(200).nullable().optional(),
  note: z.string().trim().max(1000).nullable().optional(),
  idempotencyKey: z.string().trim().min(8).max(200),
});

export const CorrectPaymentSchema = z.object({
  amount: z.string().regex(/^\d+(\.\d{1,2})?$/).optional(),
  paidAt: z.iso.datetime().optional(),
  reference: z.string().trim().max(200).nullable().optional(),
  note: z.string().trim().max(1000).nullable().optional(),
});
