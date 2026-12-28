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

router.get("/events", requireAuth, ListEvents);
router.get("/events/:id", requireAuth, GetEvent);
router.post("/events", ...access, CreateEvent);
router.patch("/events/:id", ...access, UpdateEvent);
router.post("/events/:id/publish", ...access, PublishEvent);
router.post("/events/:id/archive", ...access, ArchiveEvent);

export default router;
