import { Router } from "express";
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
  GetStudentDetail,
  ListAllStudents,
  UpdateStudentDetail,
  UpdateStudentMembership,
} from "./students.controller.js";

const studentsRouter = Router();

const membersDepartmentAccess = [
  requireAuth,
  requireSuperAdminOrDepartmentTypeRole(
    DepartmentType.MEMBERS,
    DepartmentRole.ADMIN,
    DepartmentRole.STAFF,
  ),
];

studentsRouter.get("/", ...membersDepartmentAccess, ListAllStudents);
studentsRouter.patch(
  "/:studentId/membership",
  ...membersDepartmentAccess,
  UpdateStudentMembership,
);
studentsRouter.get(
  "/:studentId",
  requireStudentOwnerOrMembersDepartment,
  GetStudentDetail,
);
studentsRouter.patch(
  "/:studentId",
  requireStudentOwnerOrMembersDepartment,
  UpdateStudentDetail,
);

export default studentsRouter;
