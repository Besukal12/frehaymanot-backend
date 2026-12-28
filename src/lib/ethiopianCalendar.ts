import { EthDateTime } from "ethiopian-calendar-date-converter";

export type EthiopianDate = {
  year: number;
  month: number;
  day: number;
};

export function validateEthiopianDate(
  value: EthiopianDate,
): EthiopianDate {
  if (
    !Number.isInteger(value.year) ||
    !Number.isInteger(value.month) ||
    !Number.isInteger(value.day)
  ) {
    throw new Error("Ethiopian date values must be integers.");
  }
  if (value.year < 1 || value.month < 1 || value.month > 13) {
    throw new Error("Invalid Ethiopian date.");
  }

  const daysInMonth = value.month === 13
    ? isEthiopianLeapYear(value.year)
      ? 6
      : 5
    : 30;

  if (value.day < 1 || value.day > daysInMonth) {
    throw new Error("Invalid Ethiopian date.");
  }

  return value;
}

export function isEthiopianLeapYear(year: number): boolean {
  return year % 4 === 3;
}

export function isValidEthiopianDate(value: EthiopianDate): boolean {
  if (
    !Number.isInteger(value.year) ||
    !Number.isInteger(value.month) ||
    !Number.isInteger(value.day) ||
    value.year < 1 ||
    value.month < 1 ||
    value.month > 13
  ) {
    return false;
  }
  const maximumDay =
    value.month === 13
      ? isEthiopianLeapYear(value.year)
        ? 6
        : 5
      : 30;
  return value.day >= 1 && value.day <= maximumDay;
}

export function ethiopianToGregorian(value: EthiopianDate): Date {
  validateEthiopianDate(value);
  const converted = new EthDateTime(
    value.year,
    value.month,
    value.day,
  ).toEuropeanDate();
  return new Date(
    Date.UTC(
      converted.getUTCFullYear(),
      converted.getUTCMonth(),
      converted.getUTCDate(),
    ),
  );
}

export function gregorianToEthiopian(value: Date): EthiopianDate {
  const converted = EthDateTime.fromEuropeanDate(
    new Date(
      Date.UTC(
        value.getUTCFullYear(),
        value.getUTCMonth(),
        value.getUTCDate(),
      ),
    ),
  );
  return {
    year: converted.year,
    month: converted.month,
    day: converted.date,
  };
}

export function ethiopianMonthRange(
  year: number,
  month: number,
): { start: Date; end: Date } {
  const start = ethiopianToGregorian({ year, month, day: 1 });
  const days = month === 13
    ? isEthiopianLeapYear(year)
      ? 6
      : 5
    : 30;
  const end = ethiopianToGregorian({ year, month, day: days });
  return { start, end };
}
