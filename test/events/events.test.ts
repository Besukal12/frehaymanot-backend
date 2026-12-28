import { describe, expect, it } from "vitest";
import {
  CreateEventSchema,
  UpdateEventSchema,
} from "../../src/modules/events/events.schema.js";

describe("Event validation", () => {
  it("requires complete event and visibility date fields", () => {
    const event = {
      title: "Sunday school celebration",
      description: "Annual gathering",
      startsAt: { year: 2019, month: 1, day: 1 },
      endsAt: { year: 2019, month: 1, day: 2 },
      location: "School",
      visibleFrom: { year: 2019, month: 1, day: 1 },
      visibleUntil: { year: 2019, month: 1, day: 2 },
    };
    expect(CreateEventSchema.safeParse(event).success).toBe(true);
    expect(
      CreateEventSchema.safeParse({ ...event, location: "" }).success,
    ).toBe(false);
  });

  it("rejects reversed event and visibility ranges", () => {
    const date = { year: 2019, month: 1, day: 1 };
    const nextDay = { year: 2019, month: 1, day: 2 };
    expect(
      CreateEventSchema.safeParse({
        title: "Invalid order",
        description: "Event",
        startsAt: nextDay,
        endsAt: date,
        location: "School",
        visibleFrom: date,
        visibleUntil: nextDay,
      }).success,
    ).toBe(false);
  });

  it("allows a partial event update to be validated independently", () => {
    expect(UpdateEventSchema.safeParse({ title: "Updated" }).success).toBe(true);
  });
});
