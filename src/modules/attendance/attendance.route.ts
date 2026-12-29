import { Router, type Request } from "express";
import { prisma } from "../../config/prisma.js";
import { singleParam } from "../../lib/expressParams.js";
import {
  DepartmentRole,
  DepartmentType,
} from "../../generated/prisma/enums.js";
import {
  requireAuth,
  requireStudentOwnerOrMembersDepartment,
  requireSuperAdminOrClassDepartmentRole,
  requireSuperAdminOrDepartmentTypeRole,
} from "../../middleware/auth.middleware.js";
import { BadRequestError, NotFoundError } from "../../core/CustomError.js";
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

const membersAccess = [
  requireAuth,
  requireSuperAdminOrDepartmentTypeRole(
    DepartmentType.MEMBERS,
    DepartmentRole.ADMIN,
    DepartmentRole.STAFF,
  ),
];

type ClassIdResolver = (req: Request) => Promise<number>;

const classFromBody: ClassIdResolver = async (req) => {
  const classId: unknown = req.body?.classId;
  if (typeof classId !== "number" || !Number.isInteger(classId) || classId < 1) {
    throw new BadRequestError("Invalid class ID.");
  }
  return classId;
};
const classFromSession: ClassIdResolver = async (req) => {
  const session = await prisma.learningSession.findUnique({
    where: { id: singleParam(req, "id") },
    select: { classId: true },
  });
  if (!session) throw new NotFoundError("Session not found.");
  return session.classId;
};
const classFromAttendanceRecord: ClassIdResolver = async (req) => {
  const record = await prisma.attendanceRecord.findUnique({
    where: { id: singleParam(req, "id") },
    select: { session: { select: { classId: true } } },
  });
  if (!record) throw new NotFoundError("Attendance record not found.");
  return record.session.classId;
};
const classAttendanceAccess = (resolveClassId: ClassIdResolver) => [
  requireAuth,
  requireSuperAdminOrClassDepartmentRole(
    resolveClassId,
    DepartmentRole.ADMIN,
    DepartmentRole.STAFF,
  ),
];

router.post("/sessions", ...classAttendanceAccess(classFromBody), CreateSession);
router.get("/sessions", requireAuth, ListSessions);
router.get("/sessions/:id", requireAuth, GetSession);
router.patch(
  "/sessions/:id",
  ...classAttendanceAccess(classFromSession),
  UpdateSession,
);
router.post(
  "/sessions/:id/qr/open",
  ...classAttendanceAccess(classFromSession),
  OpenNormalQr,
);
router.post(
  "/sessions/:id/qr/late/open",
  ...classAttendanceAccess(classFromSession),
  OpenLateQr,
);
router.post("/qr", requireAuth, SubmitQr);
router.post(
  "/sessions/:id/attendance/manual",
  ...classAttendanceAccess(classFromSession),
  RecordManual,
);
router.post(
  "/sessions/:id/attendance/finalize",
  ...classAttendanceAccess(classFromSession),
  FinalizeSession,
);
router.patch(
  "/attendance/:id",
  ...classAttendanceAccess(classFromAttendanceRecord),
  CorrectAttendance,
);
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
router.patch("/permissions/:id", ...membersAccess, async (req, res) => {
  const body = req.body as { note?: string; isActive?: boolean };
  const updated = await prisma.studentPermission.update({
    where: { id: singleParam(req, "id") },
    data: {
      ...(body.note !== undefined ? { note: body.note } : {}),
      ...(body.isActive !== undefined ? { isActive: body.isActive } : {}),
    },
  });
  res.status(200).json(updated);
});
router.post("/permissions/:id/revoke", ...membersAccess, RevokePermission);
router.get("/classes/:classId/attendance", requireAuth, ClassAttendance);
router.get("/reports/monthly", requireAuth, MonthlyAttendance);
router.get("/reports/absences", requireAuth, AbsenceReport);
router.get("/ceremony-eligibility", requireAuth, CeremonyEligibility);

export default router;
