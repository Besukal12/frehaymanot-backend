import { describe, expect, it } from "vitest";
import {
  CreateMonthlyExemptionSchema,
  GenerateObligationsSchema,
  RecordPaymentSchema,
} from "../../src/modules/finance/finance.schema.js";

describe("Finance input validation", () => {
  it("validates Ethiopian payment year and month ranges", () => {
    expect(
      GenerateObligationsSchema.safeParse({ year: 2019, month: 12 }).success,
    ).toBe(true);
    expect(
      GenerateObligationsSchema.safeParse({ year: 2019, month: 13 }).success,
    ).toBe(false);
  });

  it("requires a reason and a regular Ethiopian month for exemptions", () => {
    const exemption = {
      studentId: "9f1fb049-ace3-4f4f-9f2d-2fb9fce9587b",
      year: 2019,
      month: 12,
      reason: "Approved in person by the admin",
    };
    expect(CreateMonthlyExemptionSchema.safeParse(exemption).success).toBe(true);
    expect(
      CreateMonthlyExemptionSchema.safeParse({ ...exemption, month: 13 }).success,
    ).toBe(false);
    expect(
      CreateMonthlyExemptionSchema.safeParse({ ...exemption, reason: "ok" }).success,
    ).toBe(false);
  });

  it("requires decimal-safe money and an idempotency key", () => {
    const payment = {
      studentId: "9f1fb049-ace3-4f4f-9f2d-2fb9fce9587b",
      amount: "20.50",
      paidAt: "2027-01-01T10:00:00.000Z",
      idempotencyKey: "payment-attempt-01",
    };
    expect(RecordPaymentSchema.safeParse(payment).success).toBe(true);
    expect(
      RecordPaymentSchema.safeParse({ ...payment, amount: "20.555" }).success,
    ).toBe(false);
    expect(
      RecordPaymentSchema.safeParse({ ...payment, idempotencyKey: "short" }).success,
    ).toBe(false);
  });
});
