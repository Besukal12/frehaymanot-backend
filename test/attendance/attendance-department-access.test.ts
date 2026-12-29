import { afterEach, describe, expect, it, vi } from "vitest";
import express, { type Request } from "express";
import request from "supertest";
import {
  ClassType,
  DepartmentRole,
  DepartmentType,
  UserStatus,
} from "../../src/generated/prisma/enums.js";

const prismaMocks = vi.hoisted(() => ({
  findUser: vi.fn(),
  findClass: vi.fn(),
  findMembership: vi.fn(),
}));

vi.mock("../../src/config/prisma.js", () => ({
  prisma: {
    user: { findUnique: prismaMocks.findUser },
    class: { findUnique: prismaMocks.findClass },
    userDepartmentRole: { findUnique: prismaMocks.findMembership },
  },
}));

import { requireSuperAdminOrClassDepartmentRole } from "../../src/middleware/auth.middleware.js";

function accessApp() {
  const app = express();
  app.get(
    "/",
    (req, _res, next) => {
      req.auth = { userId: "demo-user" };
      next();
    },
    requireSuperAdminOrClassDepartmentRole(
      async (_req: Request) => 1,
      DepartmentRole.ADMIN,
      DepartmentRole.STAFF,
    ),
    (_req, res) => res.sendStatus(204),
  );
  return app;
}

describe("Attendance department access", () => {
  afterEach(() => vi.clearAllMocks());

  it.each([
    ["Course", ClassType.COURSE, DepartmentType.EDUCATION],
    ["Mezmur", ClassType.MEZMUR, DepartmentType.MEMBERS],
  ])("allows the assigned department to manage %s attendance", async (_name, classType, departmentType) => {
    prismaMocks.findUser.mockResolvedValue({
      isSuperAdmin: false,
      status: UserStatus.ACTIVE,
    });
    prismaMocks.findClass.mockResolvedValue({ type: classType });
    prismaMocks.findMembership.mockResolvedValue({
      role: DepartmentRole.STAFF,
      departmentId: 1,
      department: { type: departmentType, isActive: true },
    });

    const response = await request(accessApp()).get("/");

    expect(response.status).toBe(204);
  });

  it.each([
    [ClassType.COURSE, DepartmentType.MEZMUR],
    [ClassType.MEZMUR, DepartmentType.MEZMUR],
  ])("rejects the Mezmur department for %s attendance", async (classType, departmentType) => {
    prismaMocks.findUser.mockResolvedValue({
      isSuperAdmin: false,
      status: UserStatus.ACTIVE,
    });
    prismaMocks.findClass.mockResolvedValue({ type: classType });
    prismaMocks.findMembership.mockResolvedValue({
      role: DepartmentRole.ADMIN,
      departmentId: 2,
      department: { type: departmentType, isActive: true },
    });

    const response = await request(accessApp()).get("/");

    expect(response.status).toBe(403);
  });
});
