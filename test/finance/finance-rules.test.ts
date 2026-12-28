import { describe, expect, it } from "vitest";
import { latePenaltyForEthiopianDate } from "../../src/modules/finance/finance.rules.js";

describe("Ethiopian monthly late penalties", () => {
  it.each([
    [10, 0],
    [11, 10],
    [15, 10],
    [16, 15],
    [20, 15],
    [21, 20],
    [25, 20],
    [26, 30],
    [30, 30],
  ])("applies one penalty band on day %i", (day, expected) => {
    expect(
      latePenaltyForEthiopianDate(2018, 4, {
        year: 2018,
        month: 4,
        day,
      }),
    ).toBe(expected);
  });

  it("carries the final penalty through Pagume and later months", () => {
    expect(
      latePenaltyForEthiopianDate(2018, 12, {
        year: 2018,
        month: 13,
        day: 2,
      }),
    ).toBe(30);
    expect(
      latePenaltyForEthiopianDate(2018, 4, {
        year: 2018,
        month: 5,
        day: 1,
      }),
    ).toBe(30);
  });

  it("does not charge a future month and rejects Pagume obligations", () => {
    expect(
      latePenaltyForEthiopianDate(2018, 5, {
        year: 2018,
        month: 4,
        day: 30,
      }),
    ).toBe(0);
    expect(() =>
      latePenaltyForEthiopianDate(2018, 13, {
        year: 2018,
        month: 13,
        day: 2,
      }),
    ).toThrow(/month 1-12/);
  });
});
