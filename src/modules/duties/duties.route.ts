import { Router } from "express";
import { DepartmentRole, DepartmentType } from "../../generated/prisma/enums.js";
import {
  requireAuth,
  requireSuperAdminOrDepartmentTypeRole,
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
  ListDutyClasses,
  ListDuties,
  MyDuties,
} from "./duties.controller.js";

const router = Router();
const dutyAdminAccess = [
  requireAuth,
  requireSuperAdminOrDepartmentTypeRole(
    DepartmentType.MEMBERS,
    DepartmentRole.ADMIN,
    DepartmentRole.STAFF,
  ),
];

router.post("/", ...dutyAdminAccess, CreateDuty);
router.get("/config/classes", ...dutyAdminAccess, ListDutyClasses);
router.get("/", ...dutyAdminAccess, ListDuties);
router.get("/:id", ...dutyAdminAccess, GetDuty);
router.post(
  "/:id/calculate-eligibility",
  ...dutyAdminAccess,
  CalculateDutyEligibility,
);
router.get(
  "/:id/eligibility",
  ...dutyAdminAccess,
  GetDutyEligibility,
);
router.post(
  "/:id/students/:studentId/exclude",
  ...dutyAdminAccess,
  ExcludeDutyStudent,
);
router.post(
  "/:id/assignments",
  ...dutyAdminAccess,
  AssignDutyStudents,
);
router.post(
  "/:id/assignments/:assignmentId/cancel",
  ...dutyAdminAccess,
  CancelDutyAssignment,
);
router.post(
  "/:id/assignments/:assignmentId/complete",
  ...dutyAdminAccess,
  CompleteDutyAssignment,
);
router.get("/students/me/duties", requireAuth, MyDuties);

export default router;
