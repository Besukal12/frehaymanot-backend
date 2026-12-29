import { Router } from "express";
import {
  DepartmentRole,
  DepartmentType,
} from "../../generated/prisma/enums.js";
import {
  requireAuth,
  requireSuperAdminOrDepartmentTypeRole,
} from "../../middleware/auth.middleware.js";
import {
  CorrectPayment,
  CreateMonthlyExemption,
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
  ListMonthlyExemptions,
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

router.get("/eligible-students", ...financeAccess, EligibleStudents);
router.get("/obligations", ...financeAccess, ListObligations);
router.post("/obligations/generate", ...financeAccess, GenerateObligations);
router.get("/exemptions", ...financeAccess, ListMonthlyExemptions);
router.post("/exemptions", ...financeAdminAccess, CreateMonthlyExemption);
router.get("/students/:studentId/balance", ...financeAccess, GetBalance);
router.get("/students/:studentId/history", ...financeAccess, PaymentHistory);
router.post("/payments", ...financeAccess, RecordPayment);
router.get("/payments/:id", ...financeAccess, GetPayment);
router.patch("/payments/:id", ...financeAdminAccess, CorrectPayment);
router.post("/payments/:id/reverse", ...financeAdminAccess, ReversePayment);
router.post("/payments/:id/reassign", ...financeAdminAccess, ReassignPayment);
router.get("/reports/monthly", ...financeAccess, MonthlyReport);

export default router;
