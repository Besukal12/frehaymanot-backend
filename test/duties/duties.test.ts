import { describe, expect, it } from "vitest";
import { countedStatus } from "../../src/modules/duties/duties.service.js";
import { AttendanceStatus } from "../../src/generated/prisma/enums.js";

describe("Duty attendance eligibility", () => {
  it("counts PRESENT, LATE and EXCUSED as attended", () => {
    expect(countedStatus(AttendanceStatus.PRESENT)).toBe(true);
    expect(countedStatus(AttendanceStatus.LATE)).toBe(true);
    expect(countedStatus(AttendanceStatus.EXCUSED)).toBe(true);
  });

  it("does not count ABSENT as attended", () => {
    expect(countedStatus(AttendanceStatus.ABSENT)).toBe(false);
  });
});
