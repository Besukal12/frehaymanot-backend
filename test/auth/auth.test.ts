import { describe, expect, it } from "vitest";
import {
  ChangePasswordSchema,
  LoginSchema,
  RegisterSchema,
  StudentProfileSchema,
} from "../../src/modules/auth/auth.schema.js";

describe("Authentication and registration validation", () => {
  it("accepts valid student account credentials and rejects unknown fields", () => {
    const valid = {
      username: "student_100",
      phone: "+251911234567",
      gender: "FEMALE",
      password: "A-strong-password-123",
    };
    expect(RegisterSchema.safeParse(valid).success).toBe(true);
    expect(RegisterSchema.safeParse({ ...valid, id: "client-provided" }).success).toBe(false);
  });

  it("requires a different new password", () => {
    const same = {
      currentPassword: "A-strong-password-123",
      newPassword: "A-strong-password-123",
    };
    const changed = { ...same, newPassword: "Another-strong-password-123" };
    expect(ChangePasswordSchema.safeParse(same).success).toBe(false);
    expect(ChangePasswordSchema.safeParse(changed).success).toBe(true);
  });

  it("requires a guardian phone for a minor", () => {
    const profile = {
      fullName: "Test Student",
      dateOfBirth: "2015-03-01",
      woreda: "Woreda 1",
      area: "Area 1",
      currentStatus: "ELEMENTARY_STUDENT",
      attendedPreviousSchool: false,
    };
    expect(StudentProfileSchema.safeParse(profile).success).toBe(false);
    expect(
      StudentProfileSchema.safeParse({
        ...profile,
        guardianPhone: "+251911234567",
      }).success,
    ).toBe(true);
  });

  it("validates login credentials", () => {
    expect(
      LoginSchema.safeParse({
        username: "student_100",
        password: "A-strong-password-123",
      }).success,
    ).toBe(true);
  });
});