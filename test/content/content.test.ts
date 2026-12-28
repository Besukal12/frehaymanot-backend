import { describe, expect, it } from "vitest";
import {
  CreateLibraryItemSchema,
} from "../../src/modules/library/library.schema.js";
import {
  CreateMezmurSchema,
} from "../../src/modules/mezmur/mezmur.schema.js";
import { CreateAnnouncementSchema } from "../../src/modules/announcements/announcements.schema.js";

describe("Learning content validation", () => {
  it("limits library items to grades 1-12", () => {
    const item = { categoryId: 1, title: "Reader", gradeNumber: 12 };
    expect(CreateLibraryItemSchema.safeParse(item).success).toBe(true);
    expect(
      CreateLibraryItemSchema.safeParse({ ...item, gradeNumber: 13 }).success,
    ).toBe(false);
  });

  it("requires non-empty Mezmur lyrics", () => {
    const mezmur = { categoryId: 1, title: "Song", lyrics: "Lyrics" };
    expect(CreateMezmurSchema.safeParse(mezmur).success).toBe(true);
    expect(
      CreateMezmurSchema.safeParse({ ...mezmur, lyrics: "  " }).success,
    ).toBe(false);
  });

  it("accepts a broad announcement with no class list", () => {
    expect(
      CreateAnnouncementSchema.safeParse({
        title: "Announcement",
        body: "Body",
        audience: "EVERYONE",
      }).success,
    ).toBe(true);
  });
});
