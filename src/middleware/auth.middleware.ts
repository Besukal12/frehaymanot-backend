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
import { DepartmentRole, UserStatus } from "../generated/prisma/enums.js";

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