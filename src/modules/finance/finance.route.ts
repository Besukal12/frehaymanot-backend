import { Router } from "express";
import { DepartmentRole, DepartmentType } from "../../generated/prisma/enums.js";
import {
  requireAuth,
  requireSuperAdminOrDepartmentTypeRole,
} from "../../middleware/auth.middleware.js";
import {
  CorrectPayment,
  EligibleStudents,
  GenerateObligations,
  GetBalance,
  GetPayment,
  ListObligations,
  PaymentHistory,
  RecordPayment,
  ReversePayment,
  MonthlyReport,
  ReassignPayment,
} from "./finance.controller.js";

const router = Router();
const financeAccess = [
  requireAuth,
  requireSuperAdminOrDepartmentTypeRole(
    DepartmentType.FINANCE,
    DepartmentRole.ADMIN,
    DepartmentRole.STAFF,
  ),
];
const financeAdminAccess = [
  requireAuth,
  requireSuperAdminOrDepartmentTypeRole(
    DepartmentType.FINANCE,
    DepartmentRole.ADMIN,
  ),
];

router.get("/finance/eligible-students", ...financeAccess, EligibleStudents);
router.get("/finance/obligations", ...financeAccess, ListObligations);
router.post("/finance/obligations/generate", ...financeAccess, GenerateObligations);
router.get("/finance/students/:studentId/balance", ...financeAccess, GetBalance);
router.get("/finance/students/:studentId/history", ...financeAccess, PaymentHistory);
router.post("/finance/payments", ...financeAccess, RecordPayment);
router.get("/finance/payments/:id", ...financeAccess, GetPayment);
router.patch("/finance/payments/:id", ...financeAdminAccess, CorrectPayment);
router.post("/finance/payments/:id/reverse", ...financeAdminAccess, ReversePayment);
router.post("/finance/payments/:id/reassign", ...financeAdminAccess, ReassignPayment);
router.get("/finance/reports/monthly", ...financeAccess, MonthlyReport);

export default router;
