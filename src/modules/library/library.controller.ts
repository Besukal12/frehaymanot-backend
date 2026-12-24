import type { Request, Response } from "express";
import {
  ContentStatus,
  DepartmentRole,
  DepartmentType,
  UserStatus,
} from "../../generated/prisma/enums.js";
import {
  BadRequestError,
  ConflictError,
  NotFoundError,
  ServiceUnavailableError,
  UnauthorizedError,
} from "../../core/CustomError.js";
import { prisma } from "../../config/prisma.js";
import {
  createLibraryPdfDownloadUrl,
  deleteLibraryPdf,
  isR2LibraryPdfKey,
  LIBRARY_DOWNLOAD_URL_TTL_SECONDS,
  uploadLibraryPdf,
} from "../../config/r2.js";
import { validationError } from "../auth/auth.service.js";
import {
  CreateLibraryCategorySchema,
  CreateLibraryItemSchema,
  LibraryCategoryIdSchema,
  LibraryItemIdSchema,
  ListLibraryCategoriesQuerySchema,
  ListLibraryItemsQuerySchema,
  UpdateLibraryCategorySchema,
  UpdateLibraryItemSchema,
} from "./library.schema.js";

function hasPrismaErrorCode(error: unknown, code: string): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === code
  );
}

async function canManageLibrary(req: Request): Promise<boolean> {
  if (!req.auth) return false;

  const user = await prisma.user.findUnique({
    where: { id: req.auth.userId },
    select: {
      status: true,
      isSuperAdmin: true,
      departmentRole: {
        select: {
          role: true,
          department: { select: { type: true, isActive: true } },
        },
      },
    },
  });

  if (!user || user.status !== UserStatus.ACTIVE) {
    throw new UnauthorizedError("An active account is required.");
  }

  return (
    user.isSuperAdmin ||
    (user.departmentRole?.department.isActive === true &&
      user.departmentRole.department.type === DepartmentType.EDUCATION &&
      [DepartmentRole.ADMIN, DepartmentRole.STAFF].includes(
        user.departmentRole.role,
      ))
  );
}

function getActorId(req: Request): string {
  const actorId = req.auth?.userId;
  if (!actorId) throw new UnauthorizedError("Authentication required.");
  return actorId;
}

export async function ListLibraryCategories(req: Request, res: Response) {
  const parsed = ListLibraryCategoriesQuerySchema.safeParse(req.query);
  if (!parsed.success) throw validationError(parsed.error.issues);

  const canManage = await canManageLibrary(req);
  const { page, limit, isActive } = parsed.data;
  const where = canManage
    ? isActive === undefined
      ? {}
      : { isActive }
    : { isActive: true };

  const [items, total] = await Promise.all([
    prisma.digitalLibraryCategory.findMany({
      where,
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.digitalLibraryCategory.count({ where }),
  ]);

  res.status(200).json({
    items,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  });
}

export async function CreateLibraryCategory(req: Request, res: Response) {
  const parsed = CreateLibraryCategorySchema.safeParse(req.body);
  if (!parsed.success) throw validationError(parsed.error.issues);

  const category = await prisma.digitalLibraryCategory.create({
    data: parsed.data,
  });
  res.status(201).json(category);
}

export async function UpdateLibraryCategory(req: Request, res: Response) {
  const parsedId = LibraryCategoryIdSchema.safeParse(req.params.id);
  if (!parsedId.success) throw validationError(parsedId.error.issues);
  const parsed = UpdateLibraryCategorySchema.safeParse(req.body);
  if (!parsed.success) throw validationError(parsed.error.issues);

  try {
    const category = await prisma.digitalLibraryCategory.update({
      where: { id: parsedId.data },
      data: parsed.data,
    });
    res.status(200).json(category);
  } catch (error) {
    if (hasPrismaErrorCode(error, "P2025")) {
      throw new NotFoundError("Library category not found.");
    }
    throw error;
  }
}

const libraryItemSelect = {
  id: true,
  categoryId: true,
  title: true,
  description: true,
  gradeNumber: true,
  status: true,
  uploadedById: true,
  createdAt: true,
  updatedAt: true,
  category: {
    select: { id: true, name: true },
  },
} as const;

export async function ListLibraryItems(req: Request, res: Response) {
  const parsed = ListLibraryItemsQuerySchema.safeParse(req.query);
  if (!parsed.success) throw validationError(parsed.error.issues);

  const canManage = await canManageLibrary(req);
  const { page, limit, categoryId, gradeNumber, status, search } = parsed.data;
  const where = {
    ...(canManage
      ? status === undefined
        ? {}
        : { status }
      : { status: ContentStatus.PUBLISHED }),
    ...(categoryId === undefined ? {} : { categoryId }),
    ...(gradeNumber === undefined ? {} : { gradeNumber }),
    ...(canManage ? {} : { category: { isActive: true } }),
    ...(search
      ? { title: { contains: search, mode: "insensitive" as const } }
      : {}),
  };

  const [items, total] = await Promise.all([
    prisma.digitalLibraryItem.findMany({
      where,
      orderBy: [{ createdAt: "desc" }, { title: "asc" }],
      skip: (page - 1) * limit,
      take: limit,
      select: libraryItemSelect,
    }),
    prisma.digitalLibraryItem.count({ where }),
  ]);

  res.status(200).json({
    items,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  });
}

export async function GetLibraryItem(req: Request, res: Response) {
  const parsedId = LibraryItemIdSchema.safeParse(req.params.id);
  if (!parsedId.success) throw validationError(parsedId.error.issues);

  const canManage = await canManageLibrary(req);
  const item = await prisma.digitalLibraryItem.findFirst({
    where: {
      id: parsedId.data,
      ...(canManage
        ? {}
        : {
            status: ContentStatus.PUBLISHED,
            category: { isActive: true },
          }),
    },
    select: libraryItemSelect,
  });
  if (!item) throw new NotFoundError("Library item not found.");

  res.status(200).json(item);
}

export async function DownloadLibraryItem(req: Request, res: Response) {
  const parsedId = LibraryItemIdSchema.safeParse(req.params.id);
  if (!parsedId.success) throw validationError(parsedId.error.issues);

  const canManage = await canManageLibrary(req);
  const item = await prisma.digitalLibraryItem.findFirst({
    where: {
      id: parsedId.data,
      ...(canManage
        ? {}
        : {
            status: ContentStatus.PUBLISHED,
            category: { isActive: true },
          }),
    },
    select: {
      title: true,
      pdfUrl: true,
      pdfStorageKey: true,
    },
  });
  if (!item) throw new NotFoundError("Published library item not found.");

  let downloadUrl: string;
  let expiresInSeconds: number | null;
  if (isR2LibraryPdfKey(item.pdfStorageKey)) {
    downloadUrl = await createLibraryPdfDownloadUrl(item.pdfStorageKey);
    expiresInSeconds = LIBRARY_DOWNLOAD_URL_TTL_SECONDS;
  } else if (item.pdfUrl) {
    downloadUrl = item.pdfUrl;
    expiresInSeconds = null;
  } else {
    throw new ServiceUnavailableError("The PDF file is not available.");
  }

  res.set("Cache-Control", "no-store");
  res.status(200).json({
    title: item.title,
    downloadUrl,
    expiresInSeconds,
  });
}

export async function CreateLibraryItem(req: Request, res: Response) {
  if (!req.file) throw new BadRequestError("A PDF file is required.");
  if (
    req.file.buffer.length < 4 ||
    req.file.buffer.subarray(0, 4).toString("ascii") !== "%PDF"
  ) {
    throw new BadRequestError("The uploaded file is not a valid PDF.");
  }

  const parsed = CreateLibraryItemSchema.safeParse(req.body);
  if (!parsed.success) throw validationError(parsed.error.issues);
  const category = await prisma.digitalLibraryCategory.findFirst({
    where: { id: parsed.data.categoryId, isActive: true },
    select: { id: true },
  });
  if (!category) throw new NotFoundError("Active library category not found.");

  const pdfStorageKey = await uploadLibraryPdf(req.file.buffer);
  const item = await (async () => {
    try {
      return await prisma.digitalLibraryItem.create({
        data: {
          ...parsed.data,
          gradeNumber: parsed.data.gradeNumber ?? null,
          status: parsed.data.status ?? ContentStatus.DRAFT,
          pdfUrl: null,
          pdfStorageKey,
          uploadedById: getActorId(req),
        },
        select: libraryItemSelect,
      });
    } catch (error) {
      await deleteLibraryPdf(pdfStorageKey);
      throw error;
    }
  })();

  res.status(201).json(item);
}

export async function UpdateLibraryItem(req: Request, res: Response) {
  const parsedId = LibraryItemIdSchema.safeParse(req.params.id);
  if (!parsedId.success) throw validationError(parsedId.error.issues);
  const parsed = UpdateLibraryItemSchema.safeParse(req.body);
  if (!parsed.success) throw validationError(parsed.error.issues);
  if (
    !req.file &&
    !Object.values(parsed.data).some((value) => value !== undefined)
  ) {
    throw new BadRequestError("Provide item fields or a replacement PDF.");
  }

  if (
    req.file &&
    (req.file.buffer.length < 4 ||
      req.file.buffer.subarray(0, 4).toString("ascii") !== "%PDF")
  ) {
    throw new BadRequestError("The uploaded file is not a valid PDF.");
  }

  if (parsed.data.categoryId !== undefined) {
    const category = await prisma.digitalLibraryCategory.findFirst({
      where: { id: parsed.data.categoryId, isActive: true },
      select: { id: true },
    });
    if (!category) throw new NotFoundError("Active library category not found.");
  }

  const existing = await prisma.digitalLibraryItem.findUnique({
    where: { id: parsedId.data },
    select: { pdfStorageKey: true },
  });
  if (!existing) throw new NotFoundError("Library item not found.");

  const replacementKey = req.file
    ? await uploadLibraryPdf(req.file.buffer)
    : undefined;

  const item = await (async () => {
    try {
      return await prisma.digitalLibraryItem.update({
        where: { id: parsedId.data },
        data: {
          ...parsed.data,
          ...(replacementKey
            ? {
                pdfUrl: null,
                pdfStorageKey: replacementKey,
              }
            : {}),
        },
        select: libraryItemSelect,
      });
    } catch (error) {
      if (replacementKey) await deleteLibraryPdf(replacementKey);
      if (hasPrismaErrorCode(error, "P2025")) {
        throw new NotFoundError("Library item not found.");
      }
      throw error;
    }
  })();

  if (
    replacementKey &&
    isR2LibraryPdfKey(existing.pdfStorageKey) &&
    existing.pdfStorageKey !== replacementKey
  ) {
    await deleteLibraryPdf(existing.pdfStorageKey);
  }
  res.status(200).json(item);
}

export async function DeleteLibraryItem(req: Request, res: Response) {
  const parsedId = LibraryItemIdSchema.safeParse(req.params.id);
  if (!parsedId.success) throw validationError(parsedId.error.issues);

  const existing = await prisma.digitalLibraryItem.findUnique({
    where: { id: parsedId.data },
    select: { pdfStorageKey: true },
  });
  if (!existing) throw new NotFoundError("Library item not found.");

  try {
    await prisma.digitalLibraryItem.delete({ where: { id: parsedId.data } });
    if (isR2LibraryPdfKey(existing.pdfStorageKey)) {
      await deleteLibraryPdf(existing.pdfStorageKey);
    }
    res.status(200).json({ message: "Library item deleted successfully." });
  } catch (error) {
    if (hasPrismaErrorCode(error, "P2025")) {
      throw new NotFoundError("Library item not found.");
    }
    if (hasPrismaErrorCode(error, "P2003")) {
      throw new ConflictError("Cannot delete a library item in use.");
    }
    throw error;
  }
}

