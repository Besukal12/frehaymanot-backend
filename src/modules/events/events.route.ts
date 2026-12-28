import { Router } from "express";
import { DepartmentRole, DepartmentType } from "../../generated/prisma/enums.js";
import {
  requireAuth,
  requireSuperAdminOrDepartmentTypeRole,
} from "../../middleware/auth.middleware.js";
import {
  ArchiveEvent,
  CreateEvent,
  GetEvent,
  ListEvents,
  PublishEvent,
  UpdateEvent,
} from "./events.controller.js";

const router = Router();
const access = [
  requireAuth,
  requireSuperAdminOrDepartmentTypeRole(
    DepartmentType.EVENTS,
    DepartmentRole.ADMIN,
    DepartmentRole.STAFF,
  ),
];

router.get("/", requireAuth, ListEvents);
router.get("/:id", requireAuth, GetEvent);
router.post("/", ...access, CreateEvent);
router.patch("/:id", ...access, UpdateEvent);
router.post("/:id/publish", ...access, PublishEvent);
router.post("/:id/archive", ...access, ArchiveEvent);

export default router;
