import type { Request, Response } from "express";
import { Prisma } from "../../generated/prisma/client.js";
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
  UnauthorizedError,
} from "../../core/CustomError.js";
import { prisma } from "../../config/prisma.js";
import { validationError } from "../auth/auth.service.js";
import { uploadToCloudinary } from "../../middleware/uploadToCloudinary.js";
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
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2025"
    ) {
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
  pdfUrl: true,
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

  const uploaded = await uploadToCloudinary(
    req.file.buffer,
    req.file.mimetype,
    { filename: req.file.originalname },
  );
  const item = await prisma.digitalLibraryItem.create({
    data: {
      ...parsed.data,
      status: parsed.data.status ?? ContentStatus.DRAFT,
      pdfUrl: uploaded.secure_url,
      pdfStorageKey: uploaded.public_id,
      uploadedById: getActorId(req),
    },
    select: libraryItemSelect,
  });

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

  const replacement = req.file
    ? await uploadToCloudinary(req.file.buffer, req.file.mimetype, {
        filename: req.file.originalname,
      })
    : undefined;

  try {
    const item = await prisma.digitalLibraryItem.update({
      where: { id: parsedId.data },
      data: {
        ...parsed.data,
        ...(replacement
          ? {
              pdfUrl: replacement.secure_url,
              pdfStorageKey: replacement.public_id,
            }
          : {}),
      },
      select: libraryItemSelect,
    });
    res.status(200).json(item);
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2025"
    ) {
      throw new NotFoundError("Library item not found.");
    }
    throw error;
  }
}

export async function DeleteLibraryItem(req: Request, res: Response) {
  const parsedId = LibraryItemIdSchema.safeParse(req.params.id);
  if (!parsedId.success) throw validationError(parsedId.error.issues);

  try {
    await prisma.digitalLibraryItem.delete({ where: { id: parsedId.data } });
    res.status(200).json({ message: "Library item deleted successfully." });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2025"
    ) {
      throw new NotFoundError("Library item not found.");
    }
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2003"
    ) {
      throw new ConflictError("Cannot delete a library item in use.");
    }
    throw error;
  }
}

