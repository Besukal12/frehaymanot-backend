import type { Request, Response } from "express";
import { z } from "zod";
import { Prisma } from "../../generated/prisma/client.js";
import { prisma } from "../../config/prisma.js";
import { singleParam } from "../../lib/expressParams.js";
import {
  EnrollmentStatus,
  MembershipStatus,
  ObligationStatus,
  PaymentStatus,
  UserStatus,
} from "../../generated/prisma/enums.js";
import {
  BadRequestError,
  ConflictError,
  NotFoundError,
  UnauthorizedError,
} from "../../core/CustomError.js";
import {
  ethiopianToday,
} from "../../lib/ethiopianCalendar.js";
import { validationError } from "../auth/auth.service.js";
import {
  latePenaltyForEthiopianDate,
  refreshObligationsInTransaction,
  refreshStudentObligations,
} from "./finance.service.js";
import {
  CorrectPaymentSchema,
  CreateMonthlyExemptionSchema,
  GenerateObligationsSchema,
  ListMonthlyExemptionsSchema,
  RecordPaymentSchema,
} from "./finance.schema.js";

function parse<T>(schema: z.ZodType<T>, input: unknown): T {
  const result = schema.safeParse(input);
  if (!result.success) throw validationError(result.error.issues);
  return result.data;
}

function actorId(req: Request): string {
  if (!req.auth) throw new UnauthorizedError("Authentication required.");
  return req.auth.userId;
}

export async function EligibleStudents(_req: Request, res: Response) {
  const students = await prisma.student.findMany({
    where: {
      membershipStatus: MembershipStatus.APPROVED,
      user: { status: UserStatus.ACTIVE },
      enrollments: {
        some: {
          status: EnrollmentStatus.ACTIVE,
        },
      },
    },
    include: {
      enrollments: {
        where: { status: EnrollmentStatus.ACTIVE },
        include: { class: true },
      },
    },
  });
  res.status(200).json({ items: students });
}

export async function GenerateObligations(req: Request, res: Response) {
  const data = parse(GenerateObligationsSchema, req.body);
  const students = await prisma.student.findMany({
    where: {
      membershipStatus: MembershipStatus.APPROVED,
      user: { status: UserStatus.ACTIVE },
      enrollments: {
        some: { status: EnrollmentStatus.ACTIVE },
      },
    },
  });

  const [exemptions, existing] = await Promise.all([
    prisma.monthlyPaymentExemption.findMany({
      where: {
        studentId: { in: students.map((student) => student.id) },
        ethiopianYear: data.year,
        ethiopianMonth: data.month,
      },
      select: { id: true, studentId: true },
    }),
    prisma.monthlyObligation.findMany({
      where: {
        studentId: { in: students.map((student) => student.id) },
        ethiopianYear: data.year,
        ethiopianMonth: data.month,
      },
      select: { studentId: true },
    }),
  ]);
  const exemptionByStudent = new Map(
    exemptions.map((exemption) => [exemption.studentId, exemption.id]),
  );
  const existingStudents = new Set(existing.map((obligation) => obligation.studentId));
  const today = ethiopianToday();
  const baseFee = new Prisma.Decimal("30.00");
  const created = await prisma.monthlyObligation.createMany({
    data: students
      .filter((student) => !existingStudents.has(student.id))
      .map((student) => {
        const exemptionId = exemptionByStudent.get(student.id);
        const exempt = exemptionId !== undefined;
        const lateFee = exempt
          ? new Prisma.Decimal(0)
          : new Prisma.Decimal(
              latePenaltyForEthiopianDate(data.year, data.month, today),
            );
        return {
          studentId: student.id,
          ethiopianYear: data.year,
          ethiopianMonth: data.month,
          amountDue: exempt ? new Prisma.Decimal(0) : baseFee.plus(lateFee),
          feeSnapshot: baseFee,
          lateFee,
          status: exempt ? ObligationStatus.EXEMPT : ObligationStatus.OPEN,
          exemptionId,
        };
      }),
    skipDuplicates: true,
  });
  res.status(201).json({ generated: created.count });
}

export async function CreateMonthlyExemption(req: Request, res: Response) {
  const data = parse(CreateMonthlyExemptionSchema, req.body);
  const result = await prisma.$transaction(async (tx) => {
    const student = await tx.student.findUnique({
      where: { id: data.studentId },
      select: { id: true },
    });
    if (!student) throw new NotFoundError("Student not found.");

    const existingExemption = await tx.monthlyPaymentExemption.findUnique({
      where: {
        studentId_ethiopianYear_ethiopianMonth: {
          studentId: student.id,
          ethiopianYear: data.year,
          ethiopianMonth: data.month,
        },
      },
    });
    if (existingExemption) {
      throw new ConflictError("This student's month is already exempt.");
    }

    const obligation = await tx.monthlyObligation.findUnique({
      where: {
        studentId_ethiopianYear_ethiopianMonth: {
          studentId: student.id,
          ethiopianYear: data.year,
          ethiopianMonth: data.month,
        },
      },
      include: { allocations: true },
    });
    if (obligation && obligation.allocations.length > 0) {
      throw new ConflictError(
        "A month with recorded payment allocations cannot be exempted. Resolve its payments first.",
      );
    }

    const exemption = await tx.monthlyPaymentExemption.create({
      data: {
        studentId: student.id,
        ethiopianYear: data.year,
        ethiopianMonth: data.month,
        reason: data.reason,
        approvedById: actorId(req),
      },
    });

    if (obligation) {
      await tx.monthlyObligation.update({
        where: { id: obligation.id },
        data: {
          amountDue: new Prisma.Decimal(0),
          lateFee: new Prisma.Decimal(0),
          status: ObligationStatus.EXEMPT,
          exemptionId: exemption.id,
        },
      });
    }

    await tx.auditLog.create({
      data: {
        actorUserId: actorId(req),
        action: "MONTHLY_PAYMENT_EXEMPTED",
        entityType: "MonthlyPaymentExemption",
        entityId: exemption.id,
        metadata: {
          studentId: student.id,
          ethiopianYear: data.year,
          ethiopianMonth: data.month,
          reason: data.reason,
        },
      },
    });

    return { exemption, obligationUpdated: Boolean(obligation) };
  });
  res.status(201).json(result);
}

export async function ListMonthlyExemptions(req: Request, res: Response) {
  const query = parse(ListMonthlyExemptionsSchema, req.query);
  const where = {
    ...(query.studentId ? { studentId: query.studentId } : {}),
    ...(query.year ? { ethiopianYear: query.year } : {}),
    ...(query.month ? { ethiopianMonth: query.month } : {}),
  };
  const [items, total] = await Promise.all([
    prisma.monthlyPaymentExemption.findMany({
      where,
      include: {
        student: { select: { id: true, fullName: true } },
        approvedBy: { select: { id: true, username: true } },
        obligation: true,
      },
      orderBy: [
        { ethiopianYear: "desc" },
        { ethiopianMonth: "desc" },
        { approvedAt: "desc" },
      ],
      skip: (query.page - 1) * query.limit,
      take: query.limit,
    }),
    prisma.monthlyPaymentExemption.count({ where }),
  ]);
  res.status(200).json({
    items,
    pagination: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: Math.ceil(total / query.limit),
    },
  });
}

export async function ListObligations(req: Request, res: Response) {
  const page = Math.max(1, Number(req.query.page ?? 1));
  const limit = Math.min(100, Math.max(1, Number(req.query.limit ?? 20)));
  const where = {
    ...(req.query.studentId
      ? { studentId: String(req.query.studentId) }
      : {}),
    ...(req.query.status
      ? { status: String(req.query.status) as ObligationStatus }
      : {}),
  };
  const affected = await prisma.monthlyObligation.findMany({
    where,
    distinct: ["studentId"],
    select: { studentId: true },
  });
  await refreshStudentObligations(affected.map((row) => row.studentId));
  const [items, total] = await Promise.all([
    prisma.monthlyObligation.findMany({
      where,
      include: { student: true, allocations: true },
      orderBy: [{ ethiopianYear: "asc" }, { ethiopianMonth: "asc" }],
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.monthlyObligation.count({ where }),
  ]);
  res.status(200).json({
    items,
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
  });
}

export async function GetBalance(req: Request, res: Response) {
  const studentId = singleParam(req, "studentId");
  await refreshStudentObligations([studentId]);
  const obligations = await prisma.monthlyObligation.findMany({
    where: { studentId, status: { in: [ObligationStatus.OPEN, ObligationStatus.PARTIALLY_PAID] } },
    include: { allocations: true },
  });
  let balance = new Prisma.Decimal("0");
  for (const obligation of obligations) {
    const allocated = obligation.allocations.reduce(
      (sum, allocation) => sum.plus(allocation.amount),
      new Prisma.Decimal("0"),
    );
    balance = balance.plus(obligation.amountDue.minus(allocated));
  }
  res.status(200).json({ studentId, balance: balance.toFixed(2) });
}

export async function PaymentHistory(req: Request, res: Response) {
  const items = await prisma.payment.findMany({
    where: { studentId: singleParam(req, "studentId") },
    include: { allocations: true },
    orderBy: { paidAt: "desc" },
  });
  res.status(200).json({ items });
}

export async function RecordPayment(req: Request, res: Response) {
  const data = parse(RecordPaymentSchema, req.body);
  const existing = await prisma.payment.findUnique({
    where: { idempotencyKey: data.idempotencyKey },
  });
  if (existing) return res.status(200).json(existing);

  const result = await prisma.$transaction(async (tx) => {
    const paidAt = new Date(data.paidAt);
    await refreshObligationsInTransaction(tx, [data.studentId], paidAt);
    const payment = await tx.payment.create({
      data: {
        studentId: data.studentId,
        amount: new Prisma.Decimal(data.amount),
        paidAt,
        recordedById: actorId(req),
        reference: data.reference,
        note: data.note,
        status: PaymentStatus.RECORDED,
        idempotencyKey: data.idempotencyKey,
      },
    });

    let remaining = new Prisma.Decimal(data.amount);
    const obligations = await tx.monthlyObligation.findMany({
      where: {
        studentId: data.studentId,
        status: { in: [ObligationStatus.OPEN, ObligationStatus.PARTIALLY_PAID] },
      },
      include: { allocations: true },
      orderBy: [{ ethiopianYear: "asc" }, { ethiopianMonth: "asc" }],
    });
    for (const obligation of obligations) {
      if (remaining.lte(0)) break;
      const allocated = obligation.allocations.reduce(
        (sum, allocation) => sum.plus(allocation.amount),
        new Prisma.Decimal("0"),
      );
      const outstanding = obligation.amountDue.minus(allocated);
      if (outstanding.lte(0)) continue;
      const allocationAmount = remaining.lte(outstanding)
        ? remaining
        : outstanding;
      await tx.paymentAllocation.create({
        data: { paymentId: payment.id, obligationId: obligation.id, amount: allocationAmount },
      });
      remaining = remaining.minus(allocationAmount);
      const newAllocated = allocated.plus(allocationAmount);
      await tx.monthlyObligation.update({
        where: { id: obligation.id },
        data: {
          status: newAllocated.gte(obligation.amountDue)
            ? ObligationStatus.PAID
            : ObligationStatus.PARTIALLY_PAID,
        },
      });
    }
    await refreshObligationsInTransaction(tx, [data.studentId], new Date());
    return payment;
  });
  res.status(201).json(result);
}

export async function GetPayment(req: Request, res: Response) {
  const payment = await prisma.payment.findUnique({
    where: { id: singleParam(req, "id") },
    include: { allocations: true },
  });
  if (!payment) throw new NotFoundError("Payment not found.");
  res.status(200).json(payment);
}

export async function CorrectPayment(req: Request, res: Response) {
  const data = parse(CorrectPaymentSchema, req.body);
  const payment = await prisma.payment.update({
    where: { id: singleParam(req, "id") },
    data: {
      ...(data.amount ? { amount: new Prisma.Decimal(data.amount) } : {}),
      ...(data.paidAt ? { paidAt: new Date(data.paidAt) } : {}),
      ...(data.reference !== undefined ? { reference: data.reference } : {}),
      ...(data.note !== undefined ? { note: data.note } : {}),
    },
  });
  res.status(200).json(payment);
}

export async function ReversePayment(req: Request, res: Response) {
  const result = await prisma.$transaction(async (tx) => {
    const payment = await tx.payment.findUnique({
      where: { id: singleParam(req, "id") },
      include: { allocations: true },
    });
    if (!payment) throw new NotFoundError("Payment not found.");
    if (payment.status === PaymentStatus.REVERSED) return payment;
    await tx.paymentAllocation.deleteMany({ where: { paymentId: payment.id } });
    await tx.payment.update({
      where: { id: payment.id },
      data: {
        status: PaymentStatus.REVERSED,
        reversedAt: new Date(),
        reversedById: actorId(req),
      },
    });
    for (const allocation of payment.allocations) {
      const obligation = await tx.monthlyObligation.findUnique({
        where: { id: allocation.obligationId },
        include: { allocations: true },
      });
      if (!obligation) continue;
      const remaining = obligation.allocations
        .filter((item) => item.paymentId !== payment.id)
        .reduce((sum, item) => sum.plus(item.amount), new Prisma.Decimal("0"));
      await tx.monthlyObligation.update({
        where: { id: obligation.id },
        data: {
          status: remaining.gte(obligation.amountDue)
            ? ObligationStatus.PAID
            : remaining.gt(0)
              ? ObligationStatus.PARTIALLY_PAID
              : ObligationStatus.OPEN,
        },
      });
    }
    return tx.payment.findUnique({ where: { id: payment.id } });
  });
  res.status(200).json(result);
}

export async function ReassignPayment(req: Request, res: Response) {
  const data = req.body as { studentId: string; obligationId?: string };
  if (!z.string().uuid().safeParse(data.studentId).success) {
    throw new BadRequestError("A valid studentId is required.");
  }
  const payment = await prisma.payment.update({
    where: { id: singleParam(req, "id") },
    data: { studentId: data.studentId },
  });
  res.status(200).json(payment);
}

export async function MonthlyReport(req: Request, res: Response) {
  const year = Number(req.query.year);
  const month = Number(req.query.month);
  const affected = await prisma.monthlyObligation.findMany({
    where: {
      ...(year ? { ethiopianYear: year } : {}),
      ...(month ? { ethiopianMonth: month } : {}),
    },
    distinct: ["studentId"],
    select: { studentId: true },
  });
  await refreshStudentObligations(affected.map((row) => row.studentId));
  const obligations = await prisma.monthlyObligation.findMany({
    where: {
      ...(year ? { ethiopianYear: year } : {}),
      ...(month ? { ethiopianMonth: month } : {}),
    },
    include: { allocations: true },
  });
  res.status(200).json({ items: obligations });
}
