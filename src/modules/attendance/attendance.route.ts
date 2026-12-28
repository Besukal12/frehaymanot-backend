import { Router } from "express";
import { prisma } from "../../config/prisma.js";
import { singleParam } from "../../lib/expressParams.js";
import {
  DepartmentRole,
  DepartmentType,
} from "../../generated/prisma/enums.js";
import {
  requireAuth,
  requireStudentOwnerOrMembersDepartment,
  requireSuperAdminOrDepartmentTypeRole,
} from "../../middleware/auth.middleware.js";
import {
  CreateSession,
  ListSessions,
  GetSession,
  UpdateSession,
  OpenNormalQr,
  OpenLateQr,
  SubmitQr,
  RecordManual,
  FinalizeSession,
  CorrectAttendance,
  StudentHistory,
  AssignPermission,
  ListPermissions,
  RevokePermission,
  ClassAttendance,
  MonthlyAttendance,
  AbsenceReport,
  CeremonyEligibility,
} from "./attendance.controller.js";

const router = Router();

const courseAccess = [
  requireAuth,
  requireSuperAdminOrDepartmentTypeRole(
    DepartmentType.EDUCATION,
    DepartmentRole.ADMIN,
    DepartmentRole.STAFF,
  ),
];

const membersAccess = [
  requireAuth,
  requireSuperAdminOrDepartmentTypeRole(
    DepartmentType.MEMBERS,
    DepartmentRole.ADMIN,
    DepartmentRole.STAFF,
  ),
];

router.post("/sessions", ...courseAccess, CreateSession);
router.get("/sessions", requireAuth, ListSessions);
router.get("/sessions/:id", requireAuth, GetSession);
router.patch("/sessions/:id", ...courseAccess, UpdateSession);
router.post("/sessions/:id/qr/open", ...courseAccess, OpenNormalQr);
router.post("/sessions/:id/qr/late/open", ...courseAccess, OpenLateQr);
router.post("/attendance/qr", requireAuth, SubmitQr);
router.post("/sessions/:id/attendance/manual", ...courseAccess, RecordManual);
router.post("/sessions/:id/attendance/finalize", ...courseAccess, FinalizeSession);
router.patch("/attendance/:id", ...courseAccess, CorrectAttendance);
router.get(
  "/students/:studentId/attendance",
  requireStudentOwnerOrMembersDepartment,
  StudentHistory,
);
router.get(
  "/students/:studentId/permissions",
  requireStudentOwnerOrMembersDepartment,
  ListPermissions,
);
router.post(
  "/students/:studentId/permissions",
  ...membersAccess,
  AssignPermission,
);
router.patch(
  "/permissions/:id",
  ...membersAccess,
  (async (req, res) => {
    const body = req.body as { note?: string; isActive?: boolean };
    const updated = await prisma.studentPermission.update({
      where: { id: singleParam(req, "id") },
      data: {
        ...(body.note !== undefined ? { note: body.note } : {}),
        ...(body.isActive !== undefined ? { isActive: body.isActive } : {}),
      },
    });
    res.status(200).json(updated);
  }),
);
router.post("/permissions/:id/revoke", ...membersAccess, RevokePermission);
router.get("/classes/:classId/attendance", requireAuth, ClassAttendance);
router.get("/attendance/reports/monthly", requireAuth, MonthlyAttendance);
router.get("/attendance/reports/absences", requireAuth, AbsenceReport);
router.get("/attendance/ceremony-eligibility", requireAuth, CeremonyEligibility);

export default router;
