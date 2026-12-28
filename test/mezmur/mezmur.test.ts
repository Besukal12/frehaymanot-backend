import { describe, expect, it } from "vitest";
import {
  CreateMezmurCategorySchema,
  CreateMezmurSchema,
  CreateMezmurSubCategorySchema,
  ListMezmursQuerySchema,
} from "../../src/modules/mezmur/mezmur.schema.js";

describe("Mezmur content validation", () => {
  it("accepts category and subcategory records with valid names", () => {
    expect(
      CreateMezmurCategorySchema.safeParse({ name: "Worship" }).success,
    ).toBe(true);
    expect(
      CreateMezmurSubCategorySchema.safeParse({
        categoryId: 1,
        name: "Sunday",
      }).success,
    ).toBe(true);
    expect(
      CreateMezmurSubCategorySchema.safeParse({
        categoryId: 0,
        name: "Sunday",
      }).success,
    ).toBe(false);
  });

  it("rejects empty or oversized lyrics", () => {
    const data = { categoryId: 1, title: "Song", lyrics: "Lyrics" };
    expect(CreateMezmurSchema.safeParse(data).success).toBe(true);
    expect(
      CreateMezmurSchema.safeParse({ ...data, lyrics: " \n " }).success,
    ).toBe(false);
    expect(
      CreateMezmurSchema.safeParse({
        ...data,
        lyrics: "x".repeat(100001),
      }).success,
    ).toBe(false);
  });

  it("caps Mezmur browsing page size", () => {
    expect(ListMezmursQuerySchema.safeParse({ page: "1", limit: "100" }).success).toBe(true);
    expect(ListMezmursQuerySchema.safeParse({ limit: "101" }).success).toBe(false);
  });
});