import { describe, expect, it } from "vitest";
import {
  ethiopianToGregorian,
  ethiopianToday,
  gregorianToEthiopian,
  isEthiopianLeapYear,
  ethiopianMonthRange,
  validateEthiopianDate,
} from "../../src/lib/ethiopianCalendar.js";

describe("Ethiopian calendar service", () => {
  it("converts an Ethiopian date to Gregorian and back", () => {
    const ethiopian = { year: 2017, month: 1, day: 1 };
    const gregorian = ethiopianToGregorian(ethiopian);
    expect(gregorian.toISOString().slice(0, 10)).toBe("2024-09-11");
    expect(gregorianToEthiopian(gregorian)).toEqual(ethiopian);
  });

  it("uses the Addis Ababa day when determining today's Ethiopian date", () => {
    expect(ethiopianToday(new Date("2024-09-10T21:00:00.000Z"))).toEqual({
      year: 2017,
      month: 1,
      day: 1,
    });
  });

  it("validates Pagume in a leap year and a normal year", () => {
    expect(isEthiopianLeapYear(2019)).toBe(true);
    expect(() => validateEthiopianDate({ year: 2019, month: 13, day: 6 })).not.toThrow();
    expect(() => validateEthiopianDate({ year: 2018, month: 13, day: 6 })).toThrow();
  });

  it("returns an inclusive Ethiopian month range", () => {
    const range = ethiopianMonthRange(2019, 13);
    expect(range.start).toBeInstanceOf(Date);
    expect(range.end).toBeInstanceOf(Date);
    expect(range.end.getTime()).toBeGreaterThanOrEqual(range.start.getTime());
  });
});
