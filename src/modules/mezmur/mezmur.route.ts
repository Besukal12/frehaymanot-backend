import { Router } from "express";
import { DepartmentRole, DepartmentType } from "../../generated/prisma/enums.js";
import {
  requireAuth,
  requireSuperAdminOrDepartmentTypeRole,
} from "../../middleware/auth.middleware.js";
import {
  CreateCategory,
  CreateMezmur,
  CreateSubCategory,
  DeleteCategory,
  DeleteMezmur,
  DeleteSubCategory,
  GetMezmur,
  ListCategories,
  ListMezmurs,
  UpdateCategory,
  UpdateMezmur,
  UpdateSubCategory,
} from "./mezmur.controller.js";

const mezmurRouter = Router();

const mezmurAccess = [
  requireAuth,
  requireSuperAdminOrDepartmentTypeRole(
    DepartmentType.MEZMUR,
    DepartmentRole.ADMIN,
    DepartmentRole.STAFF,
  ),
];

const mezmurAdmin = [
  requireAuth,
  requireSuperAdminOrDepartmentTypeRole(
    DepartmentType.MEZMUR,
    DepartmentRole.ADMIN,
  ),
];

mezmurRouter.get("/mezmur-categories", ListCategories);
mezmurRouter.post("/mezmur-categories", ...mezmurAccess, CreateCategory);
mezmurRouter.patch("/mezmur-categories/:id", ...mezmurAccess, UpdateCategory);
mezmurRouter.delete("/mezmur-categories/:id", ...mezmurAdmin, DeleteCategory);

mezmurRouter.post("/mezmur-subcategories", ...mezmurAccess, CreateSubCategory);
mezmurRouter.patch(
  "/mezmur-subcategories/:id",
  ...mezmurAccess,
  UpdateSubCategory,
);
mezmurRouter.delete(
  "/mezmur-subcategories/:id",
  ...mezmurAdmin,
  DeleteSubCategory,
);

mezmurRouter.get("/mezmurs", ListMezmurs);
mezmurRouter.get("/mezmurs/:id", GetMezmur);
mezmurRouter.post("/mezmurs", ...mezmurAccess, CreateMezmur);
mezmurRouter.patch("/mezmurs/:id", ...mezmurAccess, UpdateMezmur);
mezmurRouter.delete("/mezmurs/:id", ...mezmurAdmin, DeleteMezmur);

export default mezmurRouter;