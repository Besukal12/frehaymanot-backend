import {
  Router,
  type NextFunction,
  type Request,
  type Response,
} from "express";
import { DepartmentRole } from "../../generated/prisma/enums.js";
import {
  BadRequestError,
  PayloadTooLargeError,
} from "../../core/CustomError.js";
import {
  requireAuth,
  requireSuperAdminOrDepartmentRole,
} from "../../middleware/auth.middleware.js";
import { announcementImageUpload } from "../../middleware/uploadToCloudinary.js";
import {
  ArchiveAnnouncement,
  CreateAnnouncement,
  DeleteAnnouncementImage,
  GetAnnouncement,
  ListAnnouncements,
  PublishAnnouncement,
  UpdateAnnouncement,
} from "./announcements.controller.js";

const announcementsRouter = Router();

const announcementAccess = [
  requireAuth,
  requireSuperAdminOrDepartmentRole(DepartmentRole.ADMIN, DepartmentRole.STAFF),
];

function uploadImages(req: Request, res: Response, next: NextFunction): void {
  announcementImageUpload(req, res, (error: unknown) => {
    if (!error) {
      next();
      return;
    }

    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === "LIMIT_FILE_SIZE"
    ) {
      next(new PayloadTooLargeError("Each image must be 10 MB or smaller."));
      return;
    }

    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      (error.code === "LIMIT_FILE_COUNT" ||
        error.code === "LIMIT_UNEXPECTED_FILE")
    ) {
      next(new BadRequestError("Upload up to 5 images using the images field."));
      return;
    }

    next(
      new BadRequestError(
        error instanceof Error ? error.message : "Invalid image upload.",
      ),
    );
  });
}

announcementsRouter.get("/announcements", requireAuth, ListAnnouncements);
announcementsRouter.get("/announcements/:id", requireAuth, GetAnnouncement);
announcementsRouter.post(
  "/announcements",
  ...announcementAccess,
  uploadImages,
  CreateAnnouncement,
);
announcementsRouter.patch(
  "/announcements/:id",
  ...announcementAccess,
  uploadImages,
  UpdateAnnouncement,
);
announcementsRouter.delete(
  "/announcements/:id/images/:imageId",
  ...announcementAccess,
  DeleteAnnouncementImage,
);
announcementsRouter.post(
  "/announcements/:id/publish",
  ...announcementAccess,
  PublishAnnouncement,
);
announcementsRouter.post(
  "/announcements/:id/archive",
  ...announcementAccess,
  ArchiveAnnouncement,
);

export default announcementsRouter;