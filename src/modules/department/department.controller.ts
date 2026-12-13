import { Request, Response } from "express";
import { department } from "./department.schema.js";
import { validationError } from "../auth/auth.service.js";
import { AppError } from "../../core/AppError.js";
import { BadRequestError, ConflictError, InternalError, NotFoundError } from "../../core/CustomError.js";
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
  try {
    const departments = await prisma.department.findMany({
      orderBy: [{ name: "asc" }, { id: "asc" }],
      select: {
        id: true,
        name: true,
        type: true,
        isActive: true,
        createdAt: true,
      },
    });

    res.status(200).json({
      message: "Departmets listed successfully",
      departments,
    });
  } catch (error) {
    res.status(500);
    throw new InternalError("Internal server error.");
  }
}

export async function UpdateDepartment(req: Request, res: Response) {
  try {
    const id = Number(req.params.id);
    const parsed = department.partial().safeParse(req.body);

    if (!Number.isInteger(id) || id <= 0) {
      throw new BadRequestError("Invalid department ID");
    }

    if (!parsed.success) {
      throw validationError(parsed.error.issues);
    }

    const data = parsed.data;

    const existing = await prisma.department.findUnique({
      where: { id },
    });

    if (!existing) {
      throw new NotFoundError("Department not found");
    }

    const updatedDepartment = await prisma.department.update({
      where: { id },
      data,
      select: {
        name: true,
        type: true,
        isActive: true,
      },
    });

    return res.status(200).json({
      message: "Department updated successfully.",
      department: updatedDepartment,
    });
  } catch (error) {
    if (error instanceof AppError) {
      throw error;
    }
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      throw new ConflictError("A department with this name already exists");
    }
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2025"
    ) {
      throw new NotFoundError("Department not found");
    }
    throw new InternalError("Internal server error.");
  }
}

export async function CreateDepartmentAdmin(req: Request, res: Response) {}

export async function CreateDepartmentStaff(req: Request, res: Response) {}

export async function ListStaff(req: Request, res: Response) {}

export async function UpdateStaff(req: Request, res: Response) {}
