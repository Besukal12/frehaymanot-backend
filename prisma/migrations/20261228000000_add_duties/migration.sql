CREATE TYPE "DutyType" AS ENUM ('MARRIAGE', 'NIGHT', 'MORNING', 'ADDITIONAL', 'OTHER_CHURCH');
CREATE TYPE "DutyStatus" AS ENUM ('PLANNED', 'ASSIGNED', 'COMPLETED', 'CANCELLED');
CREATE TYPE "DutyAssignmentStatus" AS ENUM ('ASSIGNED', 'COMPLETED', 'CANCELLED');
CREATE TYPE "DutyExclusionCategory" AS ENUM ('HEALTH', 'BEHAVIOR');

CREATE TABLE "Duty" (
  "id" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "type" "DutyType" NOT NULL,
  "dutyDateYear" INTEGER NOT NULL,
  "dutyDateMonth" INTEGER NOT NULL,
  "dutyDateDay" INTEGER NOT NULL,
  "dutyDate" DATE NOT NULL,
  "courseClassIds" INTEGER[] NOT NULL DEFAULT ARRAY[]::INTEGER[],
  "courseStartYear" INTEGER,
  "courseStartMonth" INTEGER,
  "courseStartDay" INTEGER,
  "courseEndYear" INTEGER,
  "courseEndMonth" INTEGER,
  "courseEndDay" INTEGER,
  "courseMinimumAttendance" INTEGER,
  "mezmurClassIds" INTEGER[] NOT NULL DEFAULT ARRAY[]::INTEGER[],
  "mezmurStartYear" INTEGER,
  "mezmurStartMonth" INTEGER,
  "mezmurStartDay" INTEGER,
  "mezmurEndYear" INTEGER,
  "mezmurEndMonth" INTEGER,
  "mezmurEndDay" INTEGER,
  "mezmurMinimumAttendance" INTEGER,
  "capacity" INTEGER,
  "status" "DutyStatus" NOT NULL DEFAULT 'PLANNED',
  "createdById" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "Duty_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "Duty_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE "DutyEligibilityDecision" (
  "id" TEXT NOT NULL,
  "dutyId" TEXT NOT NULL,
  "studentId" TEXT NOT NULL,
  "courseAttendedCount" INTEGER NOT NULL DEFAULT 0,
  "coursePresentCount" INTEGER NOT NULL DEFAULT 0,
  "courseLateCount" INTEGER NOT NULL DEFAULT 0,
  "courseExcusedCount" INTEGER NOT NULL DEFAULT 0,
  "courseAbsentCount" INTEGER NOT NULL DEFAULT 0,
  "mezmurAttendedCount" INTEGER NOT NULL DEFAULT 0,
  "mezmurPresentCount" INTEGER NOT NULL DEFAULT 0,
  "mezmurLateCount" INTEGER NOT NULL DEFAULT 0,
  "mezmurExcusedCount" INTEGER NOT NULL DEFAULT 0,
  "mezmurAbsentCount" INTEGER NOT NULL DEFAULT 0,
  "eligible" BOOLEAN NOT NULL,
  "excludedByAdmin" BOOLEAN NOT NULL DEFAULT false,
  "exclusionCategory" "DutyExclusionCategory",
  "exclusionReason" TEXT,
  "excludedById" TEXT,
  "decidedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "DutyEligibilityDecision_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "DutyEligibilityDecision_dutyId_fkey" FOREIGN KEY ("dutyId") REFERENCES "Duty"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "DutyEligibilityDecision_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "Student"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "DutyEligibilityDecision_excludedById_fkey" FOREIGN KEY ("excludedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE "DutyAssignment" (
  "id" TEXT NOT NULL,
  "dutyId" TEXT NOT NULL,
  "studentId" TEXT NOT NULL,
  "status" "DutyAssignmentStatus" NOT NULL DEFAULT 'ASSIGNED',
  "assignedById" TEXT NOT NULL,
  "assignedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "cancelledById" TEXT,
  "cancelledAt" TIMESTAMP(3),
  "cancellationReason" TEXT,
  "completedAt" TIMESTAMP(3),
  CONSTRAINT "DutyAssignment_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "DutyAssignment_dutyId_fkey" FOREIGN KEY ("dutyId") REFERENCES "Duty"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "DutyAssignment_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "Student"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "DutyAssignment_assignedById_fkey" FOREIGN KEY ("assignedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "DutyAssignment_cancelledById_fkey" FOREIGN KEY ("cancelledById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE "DutyMezmurAssignment" (
  "id" TEXT NOT NULL,
  "dutyId" TEXT NOT NULL,
  "mezmurId" INTEGER NOT NULL,
  "assignedById" TEXT NOT NULL,
  "assignedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "DutyMezmurAssignment_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "DutyMezmurAssignment_dutyId_fkey" FOREIGN KEY ("dutyId") REFERENCES "Duty"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "DutyMezmurAssignment_mezmurId_fkey" FOREIGN KEY ("mezmurId") REFERENCES "Mezmur"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "DutyMezmurAssignment_assignedById_fkey" FOREIGN KEY ("assignedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "DutyEligibilityDecision_dutyId_studentId_key" ON "DutyEligibilityDecision"("dutyId", "studentId");
CREATE UNIQUE INDEX "DutyAssignment_dutyId_studentId_key" ON "DutyAssignment"("dutyId", "studentId");
CREATE UNIQUE INDEX "DutyMezmurAssignment_dutyId_mezmurId_key" ON "DutyMezmurAssignment"("dutyId", "mezmurId");
CREATE INDEX "Duty_dutyDate_idx" ON "Duty"("dutyDate");
CREATE INDEX "Duty_status_idx" ON "Duty"("status");
CREATE INDEX "Duty_type_idx" ON "Duty"("type");
CREATE INDEX "DutyEligibilityDecision_dutyId_eligible_idx" ON "DutyEligibilityDecision"("dutyId", "eligible");
CREATE INDEX "DutyAssignment_studentId_status_idx" ON "DutyAssignment"("studentId", "status");
CREATE INDEX "DutyAssignment_dutyId_status_idx" ON "DutyAssignment"("dutyId", "status");
CREATE INDEX "DutyMezmurAssignment_mezmurId_idx" ON "DutyMezmurAssignment"("mezmurId");
