import { Request, Response } from "express";
import {
  CreateDepartmentAdminSchema,
  CreateDepartmentStaffSchema,
  DepartmentRoleUserIdSchema,
  department,
  UpdateDepartmentRoleSchema,
  UpdateStaffSchema,
} from "./department.schema.js";
import { validationError } from "../auth/auth.service.js";
import { AppError } from "../../core/AppError.js";
import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  InternalError,
  NotFoundError,
  UnauthorizedError,
} from "../../core/CustomError.js";
import { prisma } from "../../config/prisma.js";
import { Prisma } from "../../generated/prisma/client.js";
import { DepartmentRole } from "../../generated/prisma/enums.js";

const departmentRoleDetailsSelect = {
  userId: true,
  departmentId: true,
  role: true,
  createdAt: true,
  user: {
    select: {
      username: true,
      phone: true,
      gender: true,
      status: true,
      createdAt: true,
    },
  },
  department: {
    select: {
      id: true,
      name: true,
      type: true,
      isActive: true,
    },
  },
} as const;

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

export async function CreateDepartmentAdmin(req: Request, res: Response) {
  try {
    const parsed = CreateDepartmentAdminSchema.safeParse(req.body);

    if (!parsed.success) {
      throw validationError(parsed.error.issues);
    }

    const data = parsed.data;
    const createdById = req.auth?.userId;

    if (!createdById) {
      throw new UnauthorizedError("Authentication required");
    }

    const userExists = await prisma.user.findUnique({
      where: { id: data.userId },
    });

    if (!userExists) {
      throw new NotFoundError("User not found");
    }

    const departmentExists = await prisma.department.findUnique({
      where: { id: data.departmentId },
    });

    if (!departmentExists) {
      throw new NotFoundError("Department not found");
    }

    const result = await prisma.$transaction(async (tx) => {
      const department = await tx.userDepartmentRole.create({
        data: {
          userId: data.userId,
          departmentId: data.departmentId,
          role: data.role,
          createdById,
        },
        select: {
          userId: true,
          departmentId: true,
          role: true,
        },
      });

      return department;
    });

    res.status(201).json({
      message: "Department Admin Created Successfully.",
      name: result.userId,
      department: result.departmentId,
      role: result.role,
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

export async function CreateDepartmentStaff(req: Request, res: Response) {
  try {
    const parsed = CreateDepartmentStaffSchema.safeParse(req.body);

    if (!parsed.success) {
      throw validationError(parsed.error.issues);
    }

    const data = parsed.data;
    const createdById = req.auth?.userId;

    if (!createdById) {
      throw new UnauthorizedError("Authentication required");
    }
    if (
      req.departmentAccess &&
      !req.departmentAccess.isSuperAdmin &&
      req.departmentAccess.departmentId !== data.departmentId
    ) {
      throw new ForbiddenError(
        "You can only add staff to your own department",
      );
    }

    const userExists = await prisma.user.findUnique({
      where: { id: data.userId },
    });

    if (!userExists) {
      throw new NotFoundError("User not found");
    }

    const departmentExists = await prisma.department.findUnique({
      where: { id: data.departmentId },
    });

    if (!departmentExists) {
      throw new NotFoundError("Department not found");
    }

    const result = await prisma.$transaction(async (tx) => {
      const department = await tx.userDepartmentRole.create({
        data: {
          userId: data.userId,
          departmentId: data.departmentId,
          role: data.role,
          createdById,
        },
        select: {
          userId: true,
          departmentId: true,
          role: true,
        },
      });

      return department;
    });

    res.status(201).json({
      message: "Department Staff Created Successfully.",
      name: result.userId,
      department: result.departmentId,
      role: result.role,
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

export async function ListStaff(req: Request, res: Response) {
  try {
    const departmentId = req.departmentAccess?.departmentId;
    const departments = await prisma.userDepartmentRole.findMany({
      where: {
        role: DepartmentRole.STAFF,
        ...(departmentId === undefined ? {} : { departmentId }),
      },
      orderBy: { id: "asc" },
      select: departmentRoleDetailsSelect,
    });

    res.status(200).json({
      message: "Departmets Staffs listed successfully",
      departments,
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

export async function ListAdmins(req: Request, res: Response) {
  try {
    const departments = await prisma.userDepartmentRole.findMany({
      where: { role: DepartmentRole.ADMIN },
      orderBy: { id: "asc" },
      select: departmentRoleDetailsSelect,
    });

    res.status(200).json({
      message: "Departmets Admins listed successfully",
      departments,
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

async function getDepartmentRoleDetails(
  req: Request,
  res: Response,
  role: DepartmentRole,
  label: string,
) {
  try {
    const parsedId = DepartmentRoleUserIdSchema.safeParse(req.params.userId);

    if (!parsedId.success) {
      throw validationError(parsedId.error.issues);
    }

    const member = await prisma.userDepartmentRole.findFirst({
      where: {
        userId: parsedId.data,
        role,
      },
      select: departmentRoleDetailsSelect,
    });

    if (!member) {
      throw new NotFoundError(`Department ${label} not found`);
    }

    return res.status(200).json({ [label]: member });
  } catch (error) {
    if (error instanceof AppError) {
      throw error;
    }
    throw new InternalError("Internal server error.");
  }
}

export async function GetStaffDetails(req: Request, res: Response) {
  return getDepartmentRoleDetails(req, res, DepartmentRole.STAFF, "staff");
}

export async function GetAdminDetails(req: Request, res: Response) {
  return getDepartmentRoleDetails(req, res, DepartmentRole.ADMIN, "admin");
}

export async function PromoteStaffToAdmin(req: Request, res: Response) {
  try {
    const parsedId = DepartmentRoleUserIdSchema.safeParse(req.params.userId);

    if (!parsedId.success) {
      throw validationError(parsedId.error.issues);
    }

    const existingStaff = await prisma.userDepartmentRole.findUnique({
      where: { userId: parsedId.data },
      select: { role: true },
    });

    if (!existingStaff || existingStaff.role !== DepartmentRole.STAFF) {
      throw new NotFoundError("Department staff not found");
    }

    const admin = await prisma.userDepartmentRole.update({
      where: { userId: parsedId.data },
      data: { role: DepartmentRole.ADMIN },
      select: departmentRoleDetailsSelect,
    });

    return res.status(200).json({
      message: "Staff promoted to department admin successfully.",
      admin,
    });
  } catch (error) {
    if (error instanceof AppError) {
      throw error;
    }
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2025"
    ) {
      throw new NotFoundError("Department staff not found");
    }
    throw new InternalError("Internal server error.");
  }
}

export async function UpdateStaff(req: Request, res: Response) {
  try {
    const parsedId = DepartmentRoleUserIdSchema.safeParse(req.params.userId);

    if (!parsedId.success) {
      throw validationError(parsedId.error.issues);
    }

    const parsedBody = UpdateStaffSchema.safeParse(req.body);

    if (!parsedBody.success) {
      throw validationError(parsedBody.error.issues);
    }

    const access = req.departmentAccess;
    if (!access) {
      throw new UnauthorizedError("Department access required");
    }

    const existingStaff = await prisma.userDepartmentRole.findUnique({
      where: { userId: parsedId.data },
      select: { role: true, departmentId: true },
    });

    if (!existingStaff || existingStaff.role !== DepartmentRole.STAFF) {
      throw new NotFoundError("Department staff not found");
    }

    if (
      !access.isSuperAdmin &&
      (access.departmentId !== existingStaff.departmentId ||
        (parsedBody.data.departmentId !== undefined &&
          parsedBody.data.departmentId !== access.departmentId))
    ) {
      throw new ForbiddenError(
        "You can only edit staff within your own department",
      );
    }

    if (parsedBody.data.departmentId !== undefined) {
      const departmentExists = await prisma.department.findUnique({
        where: { id: parsedBody.data.departmentId },
        select: { id: true },
      });

      if (!departmentExists) {
        throw new NotFoundError("Department not found");
      }
    }

    const updatedStaff = await prisma.$transaction(async (tx) => {
      const profileData = {
        username: parsedBody.data.username,
        phone: parsedBody.data.phone,
        gender: parsedBody.data.gender,
      };

      if (Object.values(profileData).some((value) => value !== undefined)) {
        await tx.user.update({
          where: { id: parsedId.data },
          data: profileData,
        });
      }

      if (parsedBody.data.departmentId !== undefined) {
        await tx.userDepartmentRole.update({
          where: { userId: parsedId.data },
          data: { departmentId: parsedBody.data.departmentId },
        });
      }

      const updatedRole = await tx.userDepartmentRole.findUnique({
        where: { userId: parsedId.data },
        select: departmentRoleDetailsSelect,
      });

      if (!updatedRole) {
        throw new NotFoundError("Department staff not found");
      }

      return updatedRole;
    });

    return res.status(200).json({
      message: "Department staff updated successfully.",
      staff: updatedStaff,
    });
  } catch (error) {
    if (error instanceof AppError) {
      throw error;
    }
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2025"
    ) {
      throw new NotFoundError("Department staff not found");
    }
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      throw new ConflictError("Username is already in use");
    }
    throw new InternalError("Internal server error.");
  }
}

export async function UpdateAdmin(req: Request, res: Response) {
  try {
    const parsedId = DepartmentRoleUserIdSchema.safeParse(req.params.userId);

    if (!parsedId.success) {
      throw validationError(parsedId.error.issues);
    }

    const parsedBody = UpdateDepartmentRoleSchema.safeParse(req.body);

    if (!parsedBody.success) {
      throw validationError(parsedBody.error.issues);
    }

    const existingAdmin = await prisma.userDepartmentRole.findUnique({
      where: { userId: parsedId.data },
      select: { role: true },
    });

    if (!existingAdmin || existingAdmin.role !== DepartmentRole.ADMIN) {
      throw new NotFoundError("Department admin not found");
    }

    const departmentExists = await prisma.department.findUnique({
      where: { id: parsedBody.data.departmentId },
      select: { id: true },
    });

    if (!departmentExists) {
      throw new NotFoundError("Department not found");
    }

    const updatedAdmin = await prisma.userDepartmentRole.update({
      where: { userId: parsedId.data },
      data: { departmentId: parsedBody.data.departmentId },
      select: {
        userId: true,
        departmentId: true,
        role: true,
      },
    });

    return res.status(200).json({
      message: "Department admin updated successfully.",
      admin: updatedAdmin,
    });
  } catch (error) {
    if (error instanceof AppError) {
      throw error;
    }
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2025"
    ) {
      throw new NotFoundError("Department admin not found");
    }
    throw new InternalError("Internal server error.");
  }
}

async function deleteDepartmentRole(
  req: Request,
  res: Response,
  role: DepartmentRole,
  label: string,
) {
  try {
    const parsedId = DepartmentRoleUserIdSchema.safeParse(req.params.userId);

    if (!parsedId.success) {
      throw validationError(parsedId.error.issues);
    }

    const result = await prisma.userDepartmentRole.deleteMany({
      where: {
        userId: parsedId.data,
        role,
      },
    });

    if (result.count === 0) {
      throw new NotFoundError(`Department ${label} not found`);
    }

    return res.status(200).json({
      message: `Department ${label} deleted successfully.`,
    });
  } catch (error) {
    if (error instanceof AppError) {
      throw error;
    }
    throw new InternalError("Internal server error.");
  }
}

export async function DeleteDepartmentStaff(req: Request, res: Response) {
  return deleteDepartmentRole(req, res, DepartmentRole.STAFF, "staff");
}

export async function DeleteDepartmentAdmin(req: Request, res: Response) {
  return deleteDepartmentRole(req, res, DepartmentRole.ADMIN, "admin");
}
