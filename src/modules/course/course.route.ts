import {
  Router,
  type Request,
  type RequestHandler,
  type Response,
} from "express";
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

const asyncHandler =
  (
    controller: (req: Request, res: Response) => Promise<unknown>,
  ): RequestHandler =>
  (req, res, next) => {
    void controller(req, res).catch(next);
  };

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
  asyncHandler(ListCourseClasses),
);
courseRouter.post(
  "/classes/course",
  ...educationAccess,
  asyncHandler(CreateCourseClass),
);
courseRouter.get(
  "/classes/course/:classId",
  ...educationAccess,
  asyncHandler(GetCourseClass),
);
courseRouter.patch(
  "/classes/course/:classId",
  ...educationAccess,
  asyncHandler(UpdateCourseClass),
);

courseRouter.get(
  "/classes/mezmur",
  ...membersAccess,
  asyncHandler(ListMezmurClasses),
);
courseRouter.post(
  "/classes/mezmur",
  ...membersAccess,
  asyncHandler(CreateMezmurClass),
);
courseRouter.get(
  "/classes/mezmur/:classId",
  ...membersAccess,
  asyncHandler(GetMezmurClass),
);
courseRouter.patch(
  "/classes/mezmur/:classId",
  ...membersAccess,
  asyncHandler(UpdateMezmurClass),
);

courseRouter.get(
  "/course-seasons",
  ...educationAccess,
  asyncHandler(ListCourseSeasons),
);
courseRouter.post(
  "/course-seasons",
  ...educationAccess,
  asyncHandler(CreateCourseSeason),
);
courseRouter.get(
  "/course-seasons/:seasonId",
  ...educationAccess,
  asyncHandler(GetCourseSeason),
);
courseRouter.patch(
  "/course-seasons/:seasonId",
  ...educationAccess,
  asyncHandler(UpdateCourseSeason),
);

courseRouter.get(
  "/students/:studentId/course-enrollments",
  ...educationAccess,
  asyncHandler(ListStudentCourseEnrollments),
);
courseRouter.post(
  "/students/:studentId/course-enrollments",
  ...educationAccess,
  asyncHandler(CreateCourseEnrollment),
);
courseRouter.patch(
  "/course-enrollments/:enrollmentId",
  ...educationAccess,
  asyncHandler(UpdateCourseEnrollment),
);

courseRouter.get(
  "/students/:studentId/mezmur-enrollments",
  ...membersAccess,
  asyncHandler(ListStudentMezmurEnrollments),
);
courseRouter.post(
  "/students/:studentId/mezmur-enrollments",
  ...membersAccess,
  asyncHandler(CreateMezmurEnrollment),
);
courseRouter.patch(
  "/mezmur-enrollments/:enrollmentId",
  ...membersAccess,
  asyncHandler(UpdateMezmurEnrollment),
);

export default courseRouter;
