import { Router } from "express";
import { DepartmentRole } from "../../generated/prisma/enums.js";
import {
  requireAuth,
  requireSuperAdminOrDepartmentRole,
} from "../../middleware/auth.middleware.js";
import {
  AssignDutyStudents,
  CalculateDutyEligibility,
  CancelDutyAssignment,
  CompleteDutyAssignment,
  CreateDuty,
  ExcludeDutyStudent,
  GetDuty,
  GetDutyEligibility,
  ListDuties,
  MyDuties,
} from "./duties.controller.js";

const router = Router();
const dutyAdminAccess = [
  requireAuth,
  requireSuperAdminOrDepartmentRole(
    DepartmentRole.ADMIN,
    DepartmentRole.STAFF,
  ),
];

router.post("/duties", ...dutyAdminAccess, CreateDuty);
router.get("/duties", ...dutyAdminAccess, ListDuties);
router.get("/duties/:id", ...dutyAdminAccess, GetDuty);
router.post(
  "/duties/:id/calculate-eligibility",
  ...dutyAdminAccess,
  CalculateDutyEligibility,
);
router.get(
  "/duties/:id/eligibility",
  ...dutyAdminAccess,
  GetDutyEligibility,
);
router.post(
  "/duties/:id/students/:studentId/exclude",
  ...dutyAdminAccess,
  ExcludeDutyStudent,
);
router.post(
  "/duties/:id/assignments",
  ...dutyAdminAccess,
  AssignDutyStudents,
);
router.post(
  "/duties/:id/assignments/:assignmentId/cancel",
  ...dutyAdminAccess,
  CancelDutyAssignment,
);
router.post(
  "/duties/:id/assignments/:assignmentId/complete",
  ...dutyAdminAccess,
  CompleteDutyAssignment,
);
router.get("/students/me/duties", requireAuth, MyDuties);

export default router;
