import type { EthiopianDate } from "../../lib/ethiopianCalendar.js";

export function latePenaltyForEthiopianDate(
  obligationYear: number,
  obligationMonth: number,
  today: EthiopianDate,
): number {
  if (
    !Number.isInteger(obligationYear) ||
    !Number.isInteger(obligationMonth) ||
    obligationMonth < 1 ||
    obligationMonth > 12
  ) {
    throw new Error("Obligation date must use an Ethiopian year and month 1-12.");
  }

  if (
    obligationYear > today.year ||
    (obligationYear === today.year && obligationMonth > today.month)
  ) {
    return 0;
  }
  if (
    obligationYear < today.year ||
    (obligationYear === today.year && obligationMonth < today.month)
  ) {
    return 30;
  }
  if (today.day <= 10) return 0;
  if (today.day <= 15) return 10;
  if (today.day <= 20) return 15;
  if (today.day <= 25) return 20;
  return 30;
}
