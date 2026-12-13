import { Router } from "express";
import {
  requireAuth,
  requireDepartmentMemberRole,
  requireSuperAdmin,
  requireSuperAdminOrDepartmentRole,
} from "../../middleware/auth.middleware.js";
import { DepartmentRole } from "../../generated/prisma/enums.js";
import {
  CreateDepartment,
  CreateDepartmentAdmin,
  CreateDepartmentStaff,
  DeleteDepartmentAdmin,
  DeleteDepartmentStaff,
  GetAdminDetails,
  GetStaffDetails,
  UpdateAdmin,
  ListAdmins,
  ListDepartments,
  ListStaff,
  PromoteStaffToAdmin,
  UpdateDepartment,
  UpdateStaff,
} from "./department.controller.js";

const departmentRouter = Router();

departmentRouter.use(requireAuth);

departmentRouter.post("/", requireSuperAdmin, CreateDepartment);
departmentRouter.get("/", ListDepartments);
departmentRouter.patch("/:id", requireSuperAdmin, UpdateDepartment);
departmentRouter.post("/admins", requireSuperAdmin, CreateDepartmentAdmin);
departmentRouter.post(
  "/staff",
  requireSuperAdminOrDepartmentRole(DepartmentRole.ADMIN),
  CreateDepartmentStaff,
);
departmentRouter.get("/admins", requireSuperAdmin, ListAdmins);
departmentRouter.get("/admins/:userId", requireSuperAdmin, GetAdminDetails);
departmentRouter.get(
  "/staff",
  requireSuperAdminOrDepartmentRole(DepartmentRole.ADMIN),
  ListStaff,
);
departmentRouter.get(
  "/staff/:userId",
  requireSuperAdminOrDepartmentRole(DepartmentRole.ADMIN, DepartmentRole.STAFF),
  requireDepartmentMemberRole(DepartmentRole.STAFF),
  GetStaffDetails,
);
departmentRouter.patch(
  "/staff/:userId/promote",
  requireSuperAdmin,
  PromoteStaffToAdmin,
);
departmentRouter.patch(
  "/staff/:userId",
  requireSuperAdminOrDepartmentRole(DepartmentRole.ADMIN),
  requireDepartmentMemberRole(DepartmentRole.STAFF),
  UpdateStaff,
);
departmentRouter.patch("/admins/:userId", requireSuperAdmin, UpdateAdmin);
departmentRouter.delete(
  "/staff/:userId",
  requireSuperAdminOrDepartmentRole(DepartmentRole.ADMIN),
  requireDepartmentMemberRole(DepartmentRole.STAFF),
  DeleteDepartmentStaff,
);
departmentRouter.delete(
  "/admins/:userId",
  requireSuperAdmin,
  DeleteDepartmentAdmin,
);

export default departmentRouter;
