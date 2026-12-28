import { describe, expect, it } from "vitest";
import {
  AssignDutyStudentsSchema,
  CreateDutySchema,
  ExcludeDutyStudentSchema,
} from "../../src/modules/duties/duties.schema.js";

describe("Duty input validation", () => {
  it("requires at least one attendance source and accepts separate source minimums", () => {
    const duty = {
      title: "Night duty",
      type: "NIGHT",
      dutyDate: { year: 2019, month: 1, day: 10 },
      course: {
        classIds: [1, 2],
        startDate: { year: 2019, month: 1, day: 1 },
        endDate: { year: 2019, month: 2, day: 1 },
        minimumAttendance: 7,
      },
      mezmur: {
        classIds: [3],
        startDate: { year: 2019, month: 1, day: 1 },
        endDate: { year: 2019, month: 2, day: 1 },
        minimumAttendance: 4,
      },
    };
    expect(CreateDutySchema.safeParse(duty).success).toBe(true);
    expect(
      CreateDutySchema.safeParse({
        title: "No requirement",
        type: "NIGHT",
        dutyDate: { year: 2019, month: 1, day: 10 },
      }).success,
    ).toBe(false);
    expect(
      CreateDutySchema.safeParse({
        title: "Invalid Pagume day",
        type: "NIGHT",
        dutyDate: { year: 2018, month: 13, day: 6 },
        course: {
          classIds: [1],
          startDate: { year: 2019, month: 2, day: 1 },
          endDate: { year: 2019, month: 1, day: 1 },
          minimumAttendance: 2,
        },
      }).success,
    ).toBe(false);
  });

  it("requires health or behavior plus a reason to exclude a student", () => {
    expect(
      ExcludeDutyStudentSchema.safeParse({
        category: "HEALTH",
        reason: "Student reported a health issue.",
      }).success,
    ).toBe(true);
    expect(
      ExcludeDutyStudentSchema.safeParse({
        category: "UNKNOWN",
        reason: "No reason.",
      }).success,
    ).toBe(false);
  });

  it("validates explicit duplicate-assignment confirmation", () => {
    const request = {
      studentIds: ["9f1fb049-ace3-4f4f-9f2d-2fb9fce9587b"],
      mezmurIds: [4],
    };
    expect(AssignDutyStudentsSchema.safeParse(request).success).toBe(true);
    expect(
      AssignDutyStudentsSchema.safeParse({
        ...request,
        allowDuplicate: "yes",
      }).success,
    ).toBe(false);
  });
});
