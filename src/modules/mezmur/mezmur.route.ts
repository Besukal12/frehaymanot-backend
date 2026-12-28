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

mezmurRouter.get("/categories", ListCategories);
mezmurRouter.post("/categories", ...mezmurAccess, CreateCategory);
mezmurRouter.patch("/categories/:id", ...mezmurAccess, UpdateCategory);
mezmurRouter.delete("/categories/:id", ...mezmurAdmin, DeleteCategory);

mezmurRouter.post("/subcategories", ...mezmurAccess, CreateSubCategory);
mezmurRouter.patch(
  "/subcategories/:id",
  ...mezmurAccess,
  UpdateSubCategory,
);
mezmurRouter.delete(
  "/subcategories/:id",
  ...mezmurAdmin,
  DeleteSubCategory,
);

mezmurRouter.get("/", ListMezmurs);
mezmurRouter.get("/:id", GetMezmur);
mezmurRouter.post("/", ...mezmurAccess, CreateMezmur);
mezmurRouter.patch("/:id", ...mezmurAccess, UpdateMezmur);
mezmurRouter.delete("/:id", ...mezmurAdmin, DeleteMezmur);

export default mezmurRouter;