import { z } from "zod";
import { isValidEthiopianDate } from "../../lib/ethiopianCalendar.js";

export const EthiopianDateTimeSchema = z
  .object({
    year: z.number().int().min(1),
    month: z.number().int().min(1).max(13),
    day: z.number().int().min(1).max(30),
    hour: z.number().int().min(0).max(23).optional(),
    minute: z.number().int().min(0).max(59).optional(),
  })
  .refine(isValidEthiopianDate, {
    message: "Invalid Ethiopian calendar date.",
  });

function dateTimeIsBeforeOrEqual(
  first: z.infer<typeof EthiopianDateTimeSchema>,
  second: z.infer<typeof EthiopianDateTimeSchema>,
): boolean {
  return (
    first.year < second.year ||
    (first.year === second.year &&
      (first.month < second.month ||
        (first.month === second.month &&
          (first.day < second.day ||
            (first.day === second.day &&
              (first.hour ?? 0) <= (second.hour ?? 0) &&
              ((first.hour ?? 0) !== (second.hour ?? 0) ||
                (first.minute ?? 0) <= (second.minute ?? 0)))))))
  );
}

const eventFields = z.object({
  title: z.string().trim().min(1).max(200),
  description: z.string().trim().min(1).max(10000),
  startsAt: EthiopianDateTimeSchema,
  endsAt: EthiopianDateTimeSchema,
  location: z.string().trim().min(1).max(500),
  visibleFrom: EthiopianDateTimeSchema,
  visibleUntil: EthiopianDateTimeSchema,
});

function validateEventDateRanges(
  event: z.infer<typeof eventFields>,
  context: z.RefinementCtx,
): void {
    if (!dateTimeIsBeforeOrEqual(event.startsAt, event.endsAt)) {
      context.addIssue({
        code: "custom",
        path: ["endsAt"],
        message: "Event end must not be before its start.",
      });
    }
    if (!dateTimeIsBeforeOrEqual(event.visibleFrom, event.visibleUntil)) {
      context.addIssue({
        code: "custom",
        path: ["visibleUntil"],
        message: "Visibility end must not be before its start.",
      });
    }
}

export const CreateEventSchema = eventFields.superRefine(
  validateEventDateRanges,
);
export const UpdateEventSchema = eventFields.partial();
