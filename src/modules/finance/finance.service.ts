import { Prisma } from "../../generated/prisma/client.js";
import {
  ObligationStatus,
  PaymentStatus,
} from "../../generated/prisma/enums.js";
import { prisma } from "../../config/prisma.js";
import {
  ethiopianToday,
} from "../../lib/ethiopianCalendar.js";
import { latePenaltyForEthiopianDate } from "./finance.rules.js";

export { latePenaltyForEthiopianDate } from "./finance.rules.js";

export async function refreshObligationsInTransaction(
  tx: Prisma.TransactionClient,
  studentIds: string[],
  asOf: Date,
): Promise<void> {
  if (studentIds.length === 0) return;

  const today = ethiopianToday(asOf);
  const obligations = await tx.monthlyObligation.findMany({
    where: {
      studentId: { in: studentIds },
      status: { not: ObligationStatus.EXEMPT },
    },
    include: {
      allocations: {
        where: { payment: { status: PaymentStatus.RECORDED } },
      },
    },
  });

  for (const obligation of obligations) {
    const allocated = obligation.allocations.reduce(
      (total, allocation) => total.plus(allocation.amount),
      new Prisma.Decimal(0),
    );
    if (
      obligation.status === ObligationStatus.PAID &&
      allocated.gte(obligation.amountDue)
    ) {
      continue;
    }

    const feeSnapshot = new Prisma.Decimal("30.00");
    const lateFee = new Prisma.Decimal(
      latePenaltyForEthiopianDate(
        obligation.ethiopianYear,
        obligation.ethiopianMonth,
        today,
      ),
    );
    const amountDue = feeSnapshot.plus(lateFee);
    const status = allocated.gte(amountDue)
      ? ObligationStatus.PAID
      : allocated.gt(0)
        ? ObligationStatus.PARTIALLY_PAID
        : ObligationStatus.OPEN;

    if (
      !obligation.feeSnapshot.equals(feeSnapshot) ||
      !obligation.lateFee.equals(lateFee) ||
      !obligation.amountDue.equals(amountDue) ||
      obligation.status !== status
    ) {
      await tx.monthlyObligation.update({
        where: { id: obligation.id },
        data: { feeSnapshot, lateFee, amountDue, status },
      });
    }
  }
}

export async function refreshStudentObligations(
  studentIds: string[],
  asOf = new Date(),
): Promise<void> {
  await prisma.$transaction((tx) =>
    refreshObligationsInTransaction(tx, studentIds, asOf),
  );
}

export async function listStudentsWithUnsettledObligations(
  studentIds: string[],
  asOf = new Date(),
): Promise<Map<string, number>> {
  await refreshStudentObligations(studentIds, asOf);
  if (studentIds.length === 0) return new Map();
  const outstanding = await prisma.monthlyObligation.findMany({
    where: {
      studentId: { in: studentIds },
      status: {
        in: [ObligationStatus.OPEN, ObligationStatus.PARTIALLY_PAID],
      },
    },
    select: { studentId: true },
  });
  const counts = new Map<string, number>();
  for (const obligation of outstanding) {
    counts.set(
      obligation.studentId,
      (counts.get(obligation.studentId) ?? 0) + 1,
    );
  }
  return counts;
}
