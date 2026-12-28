import { describe, expect, it } from "vitest";
import {
  CreateCourseClassSchema,
  CreateCourseSeasonSchema,
  CreateMezmurClassSchema,
  CreateCourseEnrollmentSchema,
  CreateMezmurEnrollmentSchema,
  UpdateCourseEnrollmentSchema,
  UpdateMezmurEnrollmentSchema,
} from "../../src/modules/course/course.schema.js";

describe("Course and Mezmur API validation", () => {
  it("accepts valid Course grades and rejects grades outside 1-12", () => {
    expect(
      CreateCourseClassSchema.safeParse({
        type: "COURSE",
        name: "Grade 12",
        gradeNumber: 12,
      }).success,
    ).toBe(true);
    expect(
      CreateCourseClassSchema.safeParse({
        type: "COURSE",
        name: "Grade 13",
        gradeNumber: 13,
      }).success,
    ).toBe(false);
  });

  it.each([
    [4, 7],
    [8, 10],
    [11, 14],
    [15, 17],
    [18, null],
  ])("accepts the configured Mezmur age group %s-%s", (minAge, maxAge) => {
    expect(
      CreateMezmurClassSchema.safeParse({
        type: "MEZMUR",
        name: "Age group",
        minAge,
        maxAge,
      }).success,
    ).toBe(true);
  });

  it("rejects unsupported Mezmur age ranges", () => {
    expect(
      CreateMezmurClassSchema.safeParse({
        type: "MEZMUR",
        name: "Unsupported",
        minAge: 5,
        maxAge: 9,
      }).success,
    ).toBe(false);
  });

  it("requires Course seasons to have ordered date bounds", () => {
    const base = { name: "2019 Season", ethiopianStartYear: 2019 };
    expect(
      CreateCourseSeasonSchema.safeParse({
        ...base,
        startDate: "2026-09-11",
        endDate: "2027-07-07",
      }).success,
    ).toBe(true);
    expect(
      CreateCourseSeasonSchema.safeParse({
        ...base,
        startDate: "2027-07-07",
        endDate: "2026-09-11",
      }).success,
    ).toBe(false);
  });

  it("requires season linkage for Course enrollment but not Mezmur enrollment", () => {
    expect(
      CreateCourseEnrollmentSchema.safeParse({
        classId: 1,
        courseSeasonId: 2,
        attendanceNumber: 1,
      }).success,
    ).toBe(true);
    expect(
      CreateCourseEnrollmentSchema.safeParse({
        classId: 1,
        attendanceNumber: 1,
      }).success,
    ).toBe(false);
    expect(
      CreateMezmurEnrollmentSchema.safeParse({
        classId: 1,
        attendanceNumber: 1,
      }).success,
    ).toBe(true);
  });

  it("validates end and transfer enrollment actions", () => {
    expect(UpdateCourseEnrollmentSchema.safeParse({ action: "END" }).success).toBe(true);
    expect(
      UpdateCourseEnrollmentSchema.safeParse({
        action: "TRANSFER",
        classId: 2,
        attendanceNumber: 4,
      }).success,
    ).toBe(true);
    expect(
      UpdateMezmurEnrollmentSchema.safeParse({
        action: "TRANSFER",
        attendanceNumber: 4,
      }).success,
    ).toBe(false);
  });
});