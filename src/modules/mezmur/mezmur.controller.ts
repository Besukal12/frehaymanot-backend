import type { Request, Response } from "express";
import { Prisma } from "../../generated/prisma/client.js";
import { ContentStatus } from "../../generated/prisma/enums.js";
import {
  ConflictError,
  InternalError,
  NotFoundError,
  UnauthorizedError,
} from "../../core/CustomError.js";
import { prisma } from "../../config/prisma.js";
import { validationError } from "../auth/auth.service.js";
import {
  CreateMezmurCategorySchema,
  CreateMezmurSchema,
  CreateMezmurSubCategorySchema,
  ListMezmurCategoriesQuerySchema,
  ListMezmursQuerySchema,
  MezmurCategoryIdSchema,
  MezmurIdSchema,
  MezmurSubCategoryIdSchema,
  UpdateMezmurCategorySchema,
  UpdateMezmurSchema,
  UpdateMezmurSubCategorySchema,
} from "./mezmur.schema.js";

function appError(error: unknown): never {
  if (error instanceof Error && "statusCode" in error) throw error;
  throw new InternalError("Internal server error.");
}

function getCreatorId(req: Request): string {
  const creatorId = req.auth?.userId;
  if (!creatorId) throw new UnauthorizedError("Authentication required.");
  return creatorId;
}

export async function ListCategories(req: Request, res: Response) {
  const parsed = ListMezmurCategoriesQuerySchema.safeParse(req.query);
  if (!parsed.success) throw validationError(parsed.error.issues);

  const { page, limit, isActive } = parsed.data;
  const where = isActive === undefined ? { isActive: true } : { isActive };

  const [categories, total] = await Promise.all([
    prisma.mezmurCategory.findMany({
      where,
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      skip: (page - 1) * limit,
      take: limit,
      select: {
        id: true,
        name: true,
        sortOrder: true,
        isActive: true,
        categories: {
          where: { isActive: true },
          orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
          select: {
            id: true,
            name: true,
            imageUrl: true,
            imageStorageId: true,
            sortOrder: true,
            isActive: true,
          },
        },
      },
    }),
    prisma.mezmurCategory.count({ where }),
  ]);

  res.status(200).json({
    items: categories.map((category) => ({
      id: category.id,
      name: category.name,
      sortOrder: category.sortOrder,
      isActive: category.isActive,
      subCategories: category.categories,
    })),
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  });
}

export async function CreateCategory(req: Request, res: Response) {
  const parsed = CreateMezmurCategorySchema.safeParse(req.body);
  if (!parsed.success) throw validationError(parsed.error.issues);

  try {
    const existing = await prisma.mezmurCategory.findFirst({
      where: { name: parsed.data.name },
      select: { id: true },
    });
    if (existing) {
      throw new ConflictError("A mezmur category with this name already exists.");
    }
    const category = await prisma.mezmurCategory.create({
      data: parsed.data,
      select: {
        id: true,
        name: true,
        sortOrder: true,
        isActive: true,
      },
    });
    res.status(201).json(category);
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) throw new ConflictError("A mezmur category with this name already exists.");
    appError(error);
  }
}

export async function UpdateCategory(req: Request, res: Response) {
  const parsedId = MezmurCategoryIdSchema.safeParse(req.params.id);
  if (!parsedId.success) throw validationError(parsedId.error.issues);
  const parsed = UpdateMezmurCategorySchema.safeParse(req.body);
  if (!parsed.success) throw validationError(parsed.error.issues);

  try {
    if (parsed.data.name !== undefined) {
      const existing = await prisma.mezmurCategory.findFirst({
        where: { name: parsed.data.name, id: { not: parsedId.data } },
        select: { id: true },
      });
      if (existing) {
        throw new ConflictError("A mezmur category with this name already exists.");
      }
    }
    const category = await prisma.mezmurCategory.update({
      where: { id: parsedId.data },
      data: parsed.data,
      select: {
        id: true,
        name: true,
        sortOrder: true,
        isActive: true,
      },
    });
    res.status(200).json(category);
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2025"
    ) throw new NotFoundError("Mezmur category not found.");
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) throw new ConflictError("A mezmur category with this name already exists.");
    appError(error);
  }
}

export async function DeleteCategory(req: Request, res: Response) {
  const parsedId = MezmurCategoryIdSchema.safeParse(req.params.id);
  if (!parsedId.success) throw validationError(parsedId.error.issues);

  const subCategoryCount = await prisma.mezmurSubCategory.count({
    where: { categoryId: parsedId.data },
  });
  if (subCategoryCount > 0) {
    throw new ConflictError("Cannot delete a category that has subcategories.");
  }

  try {
    await prisma.mezmurCategory.delete({ where: { id: parsedId.data } });
    res.status(200).json({ message: "Mezmur category deleted successfully." });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2025"
    ) throw new NotFoundError("Mezmur category not found.");
    appError(error);
  }
}

export async function CreateSubCategory(req: Request, res: Response) {
  const parsed = CreateMezmurSubCategorySchema.safeParse(req.body);
  if (!parsed.success) throw validationError(parsed.error.issues);

  const category = await prisma.mezmurCategory.findUnique({
    where: { id: parsed.data.categoryId },
    select: { id: true },
  });
  if (!category) throw new NotFoundError("Mezmur category not found.");

  const subCategory = await prisma.mezmurSubCategory.create({
    data: parsed.data,
  });
  res.status(201).json(subCategory);
}

export async function UpdateSubCategory(req: Request, res: Response) {
  const parsedId = MezmurSubCategoryIdSchema.safeParse(req.params.id);
  if (!parsedId.success) throw validationError(parsedId.error.issues);
  const parsed = UpdateMezmurSubCategorySchema.safeParse(req.body);
  if (!parsed.success) throw validationError(parsed.error.issues);

  if (parsed.data.categoryId !== undefined) {
    const category = await prisma.mezmurCategory.findUnique({
      where: { id: parsed.data.categoryId },
      select: { id: true },
    });
    if (!category) throw new NotFoundError("Mezmur category not found.");
  }

  try {
    const subCategory = await prisma.mezmurSubCategory.update({
      where: { id: parsedId.data },
      data: parsed.data,
    });
    res.status(200).json(subCategory);
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2025"
    ) throw new NotFoundError("Mezmur subcategory not found.");
    appError(error);
  }
}

export async function DeleteSubCategory(req: Request, res: Response) {
  const parsedId = MezmurSubCategoryIdSchema.safeParse(req.params.id);
  if (!parsedId.success) throw validationError(parsedId.error.issues);

  const mezmurCount = await prisma.mezmur.count({
    where: { categoryId: parsedId.data },
  });
  if (mezmurCount > 0) {
    throw new ConflictError("Cannot delete a subcategory that has mezmurs.");
  }

  try {
    await prisma.mezmurSubCategory.delete({ where: { id: parsedId.data } });
    res.status(200).json({ message: "Mezmur subcategory deleted successfully." });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2025"
    ) throw new NotFoundError("Mezmur subcategory not found.");
    appError(error);
  }
}

const mezmurSelect = {
  id: true,
  title: true,
  status: true,
  createdAt: true,
  updatedAt: true,
  categoryId: true,
  category: {
    select: {
      id: true,
      name: true,
      sortOrder: true,
      imageUrl: true,
      category: {
        select: {
          id: true,
          name: true,
          sortOrder: true,
        },
      },
    },
  },
} as const;

export async function ListMezmurs(req: Request, res: Response) {
  const parsed = ListMezmursQuerySchema.safeParse(req.query);
  if (!parsed.success) throw validationError(parsed.error.issues);

  const { page, limit, categoryId, search } = parsed.data;
  const where = {
    status: ContentStatus.PUBLISHED,
    ...(categoryId === undefined ? {} : { categoryId }),
    ...(search
      ? { title: { contains: search, mode: "insensitive" as const } }
      : {}),
  };

  const [items, total] = await Promise.all([
    prisma.mezmur.findMany({
      where,
      orderBy: [{ createdAt: "desc" }, { title: "asc" }],
      skip: (page - 1) * limit,
      take: limit,
      select: mezmurSelect,
    }),
    prisma.mezmur.count({ where }),
  ]);

  res.status(200).json({
    items: items.map((mezmur) => ({
      id: mezmur.id,
      title: mezmur.title,
      status: mezmur.status,
      createdAt: mezmur.createdAt,
      subCategoryId: mezmur.categoryId,
      categoryId: mezmur.category.category.id,
    })),
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  });
}

export async function GetMezmur(req: Request, res: Response) {
  const parsedId = MezmurIdSchema.safeParse(req.params.id);
  if (!parsedId.success) throw validationError(parsedId.error.issues);

  const mezmur = await prisma.mezmur.findFirst({
    where: { id: parsedId.data, status: ContentStatus.PUBLISHED },
    select: {
      ...mezmurSelect,
      lyrics: true,
    },
  });
  if (!mezmur) throw new NotFoundError("Published mezmur not found.");

  res.status(200).json({
    id: mezmur.id,
    title: mezmur.title,
    lyrics: mezmur.lyrics,
    status: mezmur.status,
    createdAt: mezmur.createdAt,
    updatedAt: mezmur.updatedAt,
    subCategoryId: mezmur.categoryId,
    subCategoryName: mezmur.category.name,
    subCategoryImageUrl: mezmur.category.imageUrl,
    categoryId: mezmur.category.category.id,
    categoryName: mezmur.category.category.name,
  });
}

export async function CreateMezmur(req: Request, res: Response) {
  const parsed = CreateMezmurSchema.safeParse(req.body);
  if (!parsed.success) throw validationError(parsed.error.issues);
  const creatorId = getCreatorId(req);

  const subCategory = await prisma.mezmurSubCategory.findUnique({
    where: { id: parsed.data.categoryId },
    select: { id: true },
  });
  if (!subCategory) throw new NotFoundError("Mezmur subcategory not found.");

  const mezmur = await prisma.mezmur.create({
    data: {
      categoryId: parsed.data.categoryId,
      title: parsed.data.title,
      lyrics: parsed.data.lyrics,
      status: parsed.data.status ?? ContentStatus.DRAFT,
      createdById: creatorId,
    },
  });
  res.status(201).json(mezmur);
}

export async function UpdateMezmur(req: Request, res: Response) {
  const parsedId = MezmurIdSchema.safeParse(req.params.id);
  if (!parsedId.success) throw validationError(parsedId.error.issues);
  const parsed = UpdateMezmurSchema.safeParse(req.body);
  if (!parsed.success) throw validationError(parsed.error.issues);

  if (parsed.data.categoryId !== undefined) {
    const subCategory = await prisma.mezmurSubCategory.findUnique({
      where: { id: parsed.data.categoryId },
      select: { id: true },
    });
    if (!subCategory) throw new NotFoundError("Mezmur subcategory not found.");
  }

  try {
    const mezmur = await prisma.mezmur.update({
      where: { id: parsedId.data },
      data: parsed.data,
    });
    res.status(200).json(mezmur);
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2025"
    ) throw new NotFoundError("Mezmur not found.");
    appError(error);
  }
}

export async function DeleteMezmur(req: Request, res: Response) {
  const parsedId = MezmurIdSchema.safeParse(req.params.id);
  if (!parsedId.success) throw validationError(parsedId.error.issues);

  try {
    await prisma.mezmur.delete({ where: { id: parsedId.data } });
    res.status(200).json({ message: "Mezmur deleted successfully." });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2025"
    ) throw new NotFoundError("Mezmur not found.");
    appError(error);
  }
}
