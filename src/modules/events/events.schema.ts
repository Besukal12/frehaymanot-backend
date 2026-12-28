import { z } from "zod";

export const EthiopianDateTimeSchema = z.object({
  year: z.number().int().min(1),
  month: z.number().int().min(1).max(13),
  day: z.number().int().min(1).max(30),
  hour: z.number().int().min(0).max(23).optional(),
  minute: z.number().int().min(0).max(59).optional(),
});

export const CreateEventSchema = z.object({
  title: z.string().trim().min(1).max(200),
  description: z.string().trim().min(1).max(10000),
  startsAt: EthiopianDateTimeSchema,
  endsAt: EthiopianDateTimeSchema,
  location: z.string().trim().min(1).max(500),
  visibleFrom: EthiopianDateTimeSchema,
  visibleUntil: EthiopianDateTimeSchema,
});
