import { Request, Response } from "express";
import { department } from "./department.schema.js";
import { validationError } from "../auth/auth.service.js";
import { ConflictError } from "../../core/CustomError.js";
import { prisma } from "../../config/prisma.js";
import { Prisma } from "../../generated/prisma/client.js";

export async function CreateDepartment(req: Request, res: Response) {
  const parsed = department.safeParse(req.body);

  if (!parsed.success) {
    throw validationError(parsed.error.issues);
  }

  const data = parsed.data;

  const existingDepartment = await prisma.department.findUnique({
    where: { name: data.name },
    select: { id: true },
  });

  if (existingDepartment) {
    throw new ConflictError("A Department with this name is already exist.");
  }

  try {
    const result = await prisma.$transaction(async (tx) => {
      const department = await tx.department.create({
        data: {
          name: data.name,
          type: data.type,
        },
        select: {
          id: true,
          name: true,
          type: true,
          isActive: true,
        },
      });

      return department;
    });

    res.status(201).json({
      message: "Department Created Successfully.",
      name: result.name,
      type: result.type,
    });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    )
      throw new ConflictError("An department with this name already exists");
    throw error;
  }
}

export async function ListDepartments(req: Request, res: Response) {
  const departments = prisma.department.findMany({
    select: {
      name: true,
      type: true,
      isActive: true,
    },
  });
}

export async function UpdateDepartment(req: Request, res: Response) {}

export async function CreateDepartmentAdmin(req: Request, res: Response) {}

export async function CreateDepartmentStaff(req: Request, res: Response) {}

export async function ListStaff(req: Request, res: Response) {}

export async function UpdateStaff(req: Request, res: Response) {}
