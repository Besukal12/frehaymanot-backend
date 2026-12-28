import { describe, expect, it } from "vitest";
import {
  UpdateStudentAddressSchema,
  UpdateStudentMembershipSchema,
} from "../../src/modules/students/students.schema.js";

describe("Student management validation", () => {
  it("requires at least one valid address field", () => {
    expect(UpdateStudentAddressSchema.safeParse({}).success).toBe(false);
    expect(
      UpdateStudentAddressSchema.safeParse({ woreda: "  " }).success,
    ).toBe(false);
    expect(
      UpdateStudentAddressSchema.safeParse({ woreda: "Bole", area: "12" }).success,
    ).toBe(true);
  });

  it("accepts only supported membership statuses", () => {
    expect(
      UpdateStudentMembershipSchema.safeParse({
        membershipStatus: "APPROVED",
      }).success,
    ).toBe(true);
    expect(
      UpdateStudentMembershipSchema.safeParse({
        membershipStatus: "ACTIVE",
      }).success,
    ).toBe(false);
  });
});