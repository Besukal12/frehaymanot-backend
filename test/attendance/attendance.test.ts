import { describe, expect, it } from "vitest";
import {
  CreateSessionSchema,
  ManualAttendanceSchema,
  PermissionSchema,
  SubmitQrAttendanceSchema,
} from "../../src/modules/attendance/attendance.schema.js";
import { hashQrToken } from "../../src/modules/attendance/attendance.service.js";

describe("Attendance validation and QR token handling", () => {
  it("accepts Ethiopian dates including Pagume 6 in a leap year", () => {
    expect(
      CreateSessionSchema.safeParse({
        classId: 4,
        sessionDate: { year: 2019, month: 13, day: 6 },
        type: "ADDITIONAL",
        sessionStartTime: "2027-09-11T06:00:00.000Z",
      }).success,
    ).toBe(true);
  });

  it("rejects Pagume 6 in a non-leap Ethiopian year", () => {
    expect(
      CreateSessionSchema.safeParse({
        classId: 4,
        sessionDate: { year: 2018, month: 13, day: 6 },
        type: "REGULAR",
        sessionStartTime: "2027-09-11T06:00:00.000Z",
      }).success,
    ).toBe(false);
  });

  it("rejects a date beyond the valid day count in the final month", () => {
    expect(
      CreateSessionSchema.safeParse({
        classId: 4,
        sessionDate: { year: 2018, month: 13, day: 6 },
        type: "REGULAR",
        sessionStartTime: "2027-09-11T06:00:00.000Z",
      }).success,
    ).toBe(false);
  });

  it("rejects malformed or out-of-range QR location input", () => {
    expect(
      SubmitQrAttendanceSchema.safeParse({
        token: "x".repeat(16),
        latitude: 91,
        longitude: 38,
      }).success,
    ).toBe(false);
  });

  it("requires a session id for one-session absence", () => {
    expect(
      PermissionSchema.safeParse({ type: "ONE_SESSION_ABSENCE" }).success,
    ).toBe(false);
    expect(
      PermissionSchema.safeParse({
        type: "ONE_SESSION_ABSENCE",
        sessionId: "9f1fb049-ace3-4f4f-9f2d-2fb9fce9587b",
      }).success,
    ).toBe(true);
  });

  it("requires a complete ordered date range for recurring late", () => {
    expect(
      PermissionSchema.safeParse({
        type: "RECURRING_LATE",
        classId: 1,
      }).success,
    ).toBe(false);
    expect(
      PermissionSchema.safeParse({
        type: "RECURRING_LATE",
        classId: 1,
        validFrom: { year: 2019, month: 1, day: 1 },
        validUntil: { year: 2018, month: 13, day: 5 },
      }).success,
    ).toBe(false);
  });

  it("validates manual attendance statuses", () => {
    expect(
      ManualAttendanceSchema.safeParse({
        studentId: "9f1fb049-ace3-4f4f-9f2d-2fb9fce9587b",
        status: "EXCUSED",
      }).success,
    ).toBe(true);
    expect(
      ManualAttendanceSchema.safeParse({
        studentId: "not-a-uuid",
        status: "UNKNOWN",
      }).success,
    ).toBe(false);
  });

  it("hashes QR tokens deterministically without preserving raw values", () => {
    const token = "opaque-qr-token-value";
    const first = hashQrToken(token);
    expect(first).toHaveLength(64);
    expect(first).toBe(hashQrToken(token));
    expect(first).not.toContain(token);
  });
});
