import { Router } from "express";
import { requireAuth } from "../../middleware/auth.middleware.js";
import { CreateDepartment, ListDepartments, UpdateDepartment } from "./department.controller.js";

const departmentRouter = Router();

departmentRouter.post("/departments", CreateDepartment);
departmentRouter.get("/departments", ListDepartments);
departmentRouter.post("/departments/:id", UpdateDepartment)

export default departmentRouter;
