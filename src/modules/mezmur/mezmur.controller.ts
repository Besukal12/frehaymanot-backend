import { Request, Response } from "express";
import { prisma } from "../../config/prisma.js";
import { Prisma } from "../../generated/prisma/client.js";
import { ConflictError } from "../../core/CustomError.js";
import { validationError } from "../auth/auth.service.js";
import { CreateMezmurCategorySchema } from "./mezmur.schema.js";
import { text } from "node:stream/consumers";

export async function CreateCategory(req: Request, res: Response) {
  const parsed = CreateMezmurCategorySchema.safeParse(req.body);

  if (!parsed.success) {
    throw validationError(parsed.error.issues);
  }

  const data = parsed.data;

  const existingCategory = await prisma.mezmurCategory.findUnique({
    where: { name: data.name },
    select: { id: true },
  });

  if (existingCategory) {
    throw new ConflictError("A Category with this name already exists.");
  }
  try {
    const result = await prisma.mezmurCategory.create({where})
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    )
      throw new ConflictError("A mezmur with this name already exists.");
    throw error;
  }
}
