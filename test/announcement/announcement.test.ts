import { describe, expect, it } from "vitest";
import { CreateAnnouncementSchema } from "../../src/modules/announcements/announcements.schema.js";

describe("Announcement audience validation", () => {
  it("requires unique class IDs for a specific-class audience", () => {
    expect(
      CreateAnnouncementSchema.safeParse({
        title: "Class notice",
        body: "Notice body",
        audience: "SPECIFIC_CLASSES",
        targetClassIds: [1, 2],
      }).success,
    ).toBe(true);
    expect(
      CreateAnnouncementSchema.safeParse({
        title: "Class notice",
        body: "Notice body",
        audience: "SPECIFIC_CLASSES",
        targetClassIds: [1, 1],
      }).success,
    ).toBe(false);
  });

  it("does not allow class targeting for broad audiences", () => {
    expect(
      CreateAnnouncementSchema.safeParse({
        title: "Everyone",
        body: "Notice body",
        audience: "EVERYONE",
        targetClassIds: [1],
      }).success,
    ).toBe(false);
  });
});