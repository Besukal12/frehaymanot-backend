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
  CreateCourseClass,
  CreateCourseEnrollment,
  CreateCourseSeason,
  CreateMezmurClass,
  CreateMezmurEnrollment,
  GetCourseClass,
  GetCourseSeason,
  GetMezmurClass,
  ListCourseClasses,
  ListCourseSeasons,
  ListMezmurClasses,
  ListStudentCourseEnrollments,
  ListStudentMezmurEnrollments,
  UpdateCourseClass,
  UpdateCourseEnrollment,
  UpdateCourseSeason,
  UpdateMezmurClass,
  UpdateMezmurEnrollment,
} from "./course.controller.js";

const courseRouter = Router();

const educationAccess = [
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

courseRouter.get(
  "/classes/course",
  ...educationAccess,
  ListCourseClasses,
);
courseRouter.post(
  "/classes/course",
  ...educationAccess,
  CreateCourseClass,
);
courseRouter.get(
  "/classes/course/:classId",
  ...educationAccess,
  GetCourseClass,
);
courseRouter.patch(
  "/classes/course/:classId",
  ...educationAccess,
  UpdateCourseClass,
);

courseRouter.get(
  "/classes/mezmur",
  ...membersAccess,
  ListMezmurClasses,
);
courseRouter.post(
  "/classes/mezmur",
  ...membersAccess,
  CreateMezmurClass,
);
courseRouter.get(
  "/classes/mezmur/:classId",
  ...membersAccess,
  GetMezmurClass,
);
courseRouter.patch(
  "/classes/mezmur/:classId",
  ...membersAccess,
  UpdateMezmurClass,
);

courseRouter.get(
  "/course-seasons",
  ...educationAccess,
  ListCourseSeasons,
);
courseRouter.post(
  "/course-seasons",
  ...educationAccess,
  CreateCourseSeason,
);
courseRouter.get(
  "/course-seasons/:seasonId",
  ...educationAccess,
  GetCourseSeason,
);
courseRouter.patch(
  "/course-seasons/:seasonId",
  ...educationAccess,
  UpdateCourseSeason,
);

courseRouter.get(
  "/students/:studentId/course-enrollments",
  ...educationAccess,
  ListStudentCourseEnrollments,
);
courseRouter.post(
  "/students/:studentId/course-enrollments",
  ...educationAccess,
  CreateCourseEnrollment,
);
courseRouter.patch(
  "/course-enrollments/:enrollmentId",
  ...educationAccess,
  UpdateCourseEnrollment,
);

courseRouter.get(
  "/students/:studentId/mezmur-enrollments",
  ...membersAccess,
  ListStudentMezmurEnrollments,
);
courseRouter.post(
  "/students/:studentId/mezmur-enrollments",
  ...membersAccess,
  CreateMezmurEnrollment,
);
courseRouter.patch(
  "/mezmur-enrollments/:enrollmentId",
  ...membersAccess,
  UpdateMezmurEnrollment,
);

export default courseRouter;
