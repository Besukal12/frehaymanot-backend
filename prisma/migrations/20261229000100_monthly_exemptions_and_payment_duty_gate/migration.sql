ALTER TABLE "MonthlyObligation"
ADD COLUMN "lateFee" DECIMAL(10,2) NOT NULL DEFAULT 0,
ADD COLUMN "exemptionId" TEXT;

UPDATE "MonthlyObligation"
SET "feeSnapshot" = 30.00,
    "amountDue" = 30.00 + "lateFee"
WHERE "status" IN ('OPEN', 'PARTIALLY_PAID');

CREATE TABLE "MonthlyPaymentExemption" (
  "id" TEXT NOT NULL,
  "studentId" TEXT NOT NULL,
  "ethiopianYear" INTEGER NOT NULL,
  "ethiopianMonth" INTEGER NOT NULL,
  "reason" TEXT NOT NULL,
  "approvedById" TEXT NOT NULL,
  "approvedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "MonthlyPaymentExemption_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "MonthlyPaymentExemption_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "Student"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "MonthlyPaymentExemption_approvedById_fkey" FOREIGN KEY ("approvedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

ALTER TABLE "MonthlyObligation"
ADD CONSTRAINT "MonthlyObligation_exemptionId_fkey" FOREIGN KEY ("exemptionId") REFERENCES "MonthlyPaymentExemption"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "DutyEligibilityDecision"
ADD COLUMN "paymentEligible" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN "unpaidObligationCount" INTEGER NOT NULL DEFAULT 0;

CREATE UNIQUE INDEX "MonthlyPaymentExemption_studentId_ethiopianYear_ethiopianMonth_key"
ON "MonthlyPaymentExemption"("studentId", "ethiopianYear", "ethiopianMonth");

CREATE INDEX "MonthlyPaymentExemption_ethiopianYear_ethiopianMonth_idx"
ON "MonthlyPaymentExemption"("ethiopianYear", "ethiopianMonth");

CREATE UNIQUE INDEX "MonthlyObligation_exemptionId_key"
ON "MonthlyObligation"("exemptionId");
