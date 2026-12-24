import {
  Router,
  type NextFunction,
  type Request,
  type Response,
} from "express";
import { DepartmentRole, DepartmentType } from "../../generated/prisma/enums.js";
import {
  BadRequestError,
  PayloadTooLargeError,
  UnauthorizedError,
} from "../../core/CustomError.js";
import {
  requireAuth,
  requireSuperAdminOrDepartmentTypeRole,
} from "../../middleware/auth.middleware.js";
import upload from "../../middleware/uploadToCloudinary.js";
import { verifyAccessToken } from "../../lib/token.js";
import {
  CreateLibraryCategory,
  CreateLibraryItem,
  DownloadLibraryItem,
  DeleteLibraryItem,
  GetLibraryItem,
  ListLibraryCategories,
  ListLibraryItems,
  UpdateLibraryCategory,
  UpdateLibraryItem,
} from "./library.controller.js";

const libraryRouter = Router();

const educationAccess = [
  requireAuth,
  requireSuperAdminOrDepartmentTypeRole(
    DepartmentType.EDUCATION,
    DepartmentRole.ADMIN,
    DepartmentRole.STAFF,
  ),
];

const educationAdmin = [
  requireAuth,
  requireSuperAdminOrDepartmentTypeRole(
    DepartmentType.EDUCATION,
    DepartmentRole.ADMIN,
  ),
];

function optionalAuth(req: Request, _res: Response, next: NextFunction): void {
  const authorization = req.get("authorization");
  if (!authorization) {
    next();
    return;
  }
  const match = /^Bearer\s+(\S+)$/i.exec(authorization);
  if (!match) throw new UnauthorizedError("Authentication required.");
  req.auth = verifyAccessToken(match[1]);
  next();
}

function uploadPdf(req: Request, res: Response, next: NextFunction): void {
  upload.single("pdf")(req, res, (error: unknown) => {
    if (error) {
      if (
        typeof error === "object" &&
        error !== null &&
        "code" in error &&
        error.code === "LIMIT_FILE_SIZE"
      ) {
        next(new PayloadTooLargeError("PDF files must be 10 MB or smaller."));
        return;
      }
      next(
        new BadRequestError(
          error instanceof Error ? error.message : "Invalid PDF upload.",
        ),
      );
      return;
    }
    next();
  });
}

libraryRouter.get("/library/categories", optionalAuth, ListLibraryCategories);
libraryRouter.post(
  "/library/categories",
  ...educationAccess,
  CreateLibraryCategory,
);
libraryRouter.patch(
  "/library/categories/:id",
  ...educationAccess,
  UpdateLibraryCategory,
);

libraryRouter.get("/library/items", optionalAuth, ListLibraryItems);
libraryRouter.get("/library/items/:id", optionalAuth, GetLibraryItem);
libraryRouter.get(
  "/library/items/:id/download",
  requireAuth,
  DownloadLibraryItem,
);
libraryRouter.post(
  "/library/items",
  ...educationAccess,
  uploadPdf,
  CreateLibraryItem,
);
libraryRouter.patch(
  "/library/items/:id",
  ...educationAccess,
  uploadPdf,
  UpdateLibraryItem,
);
libraryRouter.delete(
  "/library/items/:id",
  ...educationAdmin,
  DeleteLibraryItem,
);

export default libraryRouter;

