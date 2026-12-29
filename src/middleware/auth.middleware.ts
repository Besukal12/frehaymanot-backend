import type { NextFunction, Request, Response } from "express";
import { z } from "zod";
import { verifyAccessToken } from "../lib/token.js";
import {
  BadRequestError,
  ForbiddenError,
  NotFoundError,
  UnauthorizedError,
} from "../core/CustomError.js";
import { prisma } from "../config/prisma.js";
import {
  ClassType,
  DepartmentRole,
  DepartmentType,
  UserStatus,
} from "../generated/prisma/enums.js";

type DepartmentAccess = {
  isSuperAdmin: boolean;
  departmentId?: number;
  role?: DepartmentRole;
};

declare global {
  namespace Express {
    interface Request {
      auth?: { userId: string };
      departmentAccess?: DepartmentAccess;
    }
  }
}

export function requireAuth(
  req: Request,
  _res: Response,
  next: NextFunction,
): void {
  const match = /^Bearer\s+(\S+)$/i.exec(req.get("authorization") ?? "");
  if (!match) throw new UnauthorizedError("Authentication required.");

  req.auth = verifyAccessToken(match[1]);
  next();
}


export async function requireSuperAdmin(
  req: Request,
  _res: Response,
  next: NextFunction,
): Promise<void> {
  if (!req.auth) throw new UnauthorizedError("Authentication required.");

  const user = await prisma.user.findUnique({
    where: { id: req.auth.userId },
    select: { isSuperAdmin: true, status: true },
  });

  if (!user || user.status !== UserStatus.ACTIVE) {
    throw new UnauthorizedError("An active account is required.");
  }
  if (!user.isSuperAdmin)
    throw new ForbiddenError("Super admin access is required.");

  req.departmentAccess = { isSuperAdmin: true };
  next();
}

export function requireDepartmentRole(...roles: DepartmentRole[]) {
  return async (
    req: Request,
    _res: Response,
    next: NextFunction,
  ): Promise<void> => {
    if (!req.auth) throw new UnauthorizedError("Authentication required.");

    const user = await prisma.user.findUnique({
      where: { id: req.auth.userId },
      select: { status: true },
    });

    if (!user || user.status !== UserStatus.ACTIVE) {
      throw new UnauthorizedError("An active account is required.");
    }

    const membership = await prisma.userDepartmentRole.findUnique({
      where: { userId: req.auth.userId },
      select: {
        role: true,
        departmentId: true,
        department: { select: { isActive: true } },
      },
    });

    if (
      !membership ||
      !membership.department.isActive ||
      !roles.includes(membership.role)
    ) {
      throw new ForbiddenError(
        "You do not have the required department role.",
      );
    }

    req.departmentAccess = {
      isSuperAdmin: false,
      departmentId: membership.departmentId,
      role: membership.role,
    };
    next();
  };
}

export function requireSuperAdminOrDepartmentRole(
  ...roles: DepartmentRole[]
) {
  return async (
    req: Request,
    _res: Response,
    next: NextFunction,
  ): Promise<void> => {
    if (!req.auth) throw new UnauthorizedError("Authentication required.");

    const user = await prisma.user.findUnique({
      where: { id: req.auth.userId },
      select: { isSuperAdmin: true, status: true },
    });

    if (!user || user.status !== UserStatus.ACTIVE) {
      throw new UnauthorizedError("An active account is required.");
    }

    if (user.isSuperAdmin) {
      req.departmentAccess = { isSuperAdmin: true };
      next();
      return;
    }

    const membership = await prisma.userDepartmentRole.findUnique({
      where: { userId: req.auth.userId },
      select: {
        role: true,
        departmentId: true,
        department: { select: { isActive: true } },
      },
    });

    if (
      !membership ||
      !membership.department.isActive ||
      !roles.includes(membership.role)
    ) {
      throw new ForbiddenError(
        "You do not have the required department role.",
      );
    }

    req.departmentAccess = {
      isSuperAdmin: false,
      departmentId: membership.departmentId,
      role: membership.role,
    };
    next();
  };
}

export function requireSuperAdminOrDepartmentTypeRole(
  departmentType: DepartmentType,
  ...roles: DepartmentRole[]
) {
  return async (
    req: Request,
    _res: Response,
    next: NextFunction,
  ): Promise<void> => {
    if (!req.auth) throw new UnauthorizedError("Authentication required.");

    const user = await prisma.user.findUnique({
      where: { id: req.auth.userId },
      select: { isSuperAdmin: true, status: true },
    });

    if (!user || user.status !== UserStatus.ACTIVE) {
      throw new UnauthorizedError("An active account is required.");
    }

    if (user.isSuperAdmin) {
      req.departmentAccess = { isSuperAdmin: true };
      next();
      return;
    }

    const membership = await prisma.userDepartmentRole.findUnique({
      where: { userId: req.auth.userId },
      select: {
        role: true,
        departmentId: true,
        department: { select: { type: true, isActive: true } },
      },
    });

    if (
      !membership ||
      !membership.department.isActive ||
      membership.department.type !== departmentType ||
      !roles.includes(membership.role)
    ) {
      throw new ForbiddenError(
        `Access requires an active ${departmentType.toLowerCase()} department role.`,
      );
    }

    req.departmentAccess = {
      isSuperAdmin: false,
      departmentId: membership.departmentId,
      role: membership.role,
    };
    next();
  };
}

export function requireSuperAdminOrClassDepartmentRole(
  resolveClassId: (req: Request) => Promise<number>,
  ...roles: DepartmentRole[]
) {
  return async (
    req: Request,
    _res: Response,
    next: NextFunction,
  ): Promise<void> => {
    if (!req.auth) throw new UnauthorizedError("Authentication required.");

    const user = await prisma.user.findUnique({
      where: { id: req.auth.userId },
      select: { isSuperAdmin: true, status: true },
    });

    if (!user || user.status !== UserStatus.ACTIVE) {
      throw new UnauthorizedError("An active account is required.");
    }

    if (user.isSuperAdmin) {
      req.departmentAccess = { isSuperAdmin: true };
      next();
      return;
    }

    const classId = await resolveClassId(req);
    const classRecord = await prisma.class.findUnique({
      where: { id: classId },
      select: { type: true },
    });
    if (!classRecord) throw new NotFoundError("Class not found.");

    const departmentType =
      classRecord.type === ClassType.COURSE
        ? DepartmentType.EDUCATION
        : DepartmentType.MEMBERS;
    const membership = await prisma.userDepartmentRole.findUnique({
      where: { userId: req.auth.userId },
      select: {
        role: true,
        departmentId: true,
        department: { select: { type: true, isActive: true } },
      },
    });

    if (
      !membership ||
      !membership.department.isActive ||
      membership.department.type !== departmentType ||
      !roles.includes(membership.role)
    ) {
      throw new ForbiddenError(
        `Access requires an active ${departmentType.toLowerCase()} department role.`,
      );
    }

    req.departmentAccess = {
      isSuperAdmin: false,
      departmentId: membership.departmentId,
      role: membership.role,
    };
    next();
  };
}

export async function requireStudentOwnerOrMembersDepartment(
  req: Request,
  _res: Response,
  next: NextFunction,
): Promise<void> {
  if (!req.auth) throw new UnauthorizedError("Authentication required.");

  const parsedStudentId = z.uuid().safeParse(req.params.studentId);
  if (!parsedStudentId.success) {
    throw new BadRequestError("Invalid student ID.");
  }

  const user = await prisma.user.findUnique({
    where: { id: req.auth.userId },
    select: { isSuperAdmin: true, status: true },
  });

  if (!user || user.status !== UserStatus.ACTIVE) {
    throw new UnauthorizedError("An active account is required.");
  }

  if (user.isSuperAdmin) {
    req.departmentAccess = { isSuperAdmin: true };
    next();
    return;
  }

  const membership = await prisma.userDepartmentRole.findUnique({
    where: { userId: req.auth.userId },
    select: {
      role: true,
      departmentId: true,
      department: { select: { type: true, isActive: true } },
    },
  });

  if (
    membership?.department.isActive &&
    membership.department.type === DepartmentType.MEMBERS &&
    [DepartmentRole.ADMIN, DepartmentRole.STAFF].includes(membership.role)
  ) {
    req.departmentAccess = {
      isSuperAdmin: false,
      departmentId: membership.departmentId,
      role: membership.role,
    };
    next();
    return;
  }

  const ownedStudent = await prisma.student.findFirst({
    where: {
      id: parsedStudentId.data,
      userId: req.auth.userId,
    },
    select: { id: true },
  });

  if (!ownedStudent) {
    throw new NotFoundError("Student not found.");
  }

  next();
}

export function requireDepartmentMemberRole(role: DepartmentRole) {
  return async (
    req: Request,
    _res: Response,
    next: NextFunction,
  ): Promise<void> => {
    const access = req.departmentAccess;
    if (!access) {
      throw new ForbiddenError("Department access is required.");
    }

    const parsedUserId = z.uuid().safeParse(req.params.userId);
    if (!parsedUserId.success) {
      throw new BadRequestError("Invalid user ID.");
    }

    const member = await prisma.userDepartmentRole.findUnique({
      where: { userId: parsedUserId.data },
      select: { role: true, departmentId: true },
    });

    if (!member || member.role !== role) {
      throw new NotFoundError("Department member not found.");
    }

    if (
      !access.isSuperAdmin &&
      member.departmentId !== access.departmentId
    ) {
      throw new NotFoundError("Department member not found.");
    }

    if (
      !access.isSuperAdmin &&
      access.role === DepartmentRole.STAFF &&
      req.auth?.userId !== parsedUserId.data
    ) {
      throw new NotFoundError("Department member not found.");
    }

    next();
  };
}