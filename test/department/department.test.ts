import { describe, expect, it } from "vitest";
import {
  CreateDepartmentAdminSchema,
  CreateDepartmentStaffSchema,
  UpdateDepartmentSchema,
  UpdateStaffSchema,
  department,
} from "../../src/modules/department/department.schema.js";

describe("Department and staff validation", () => {
  it("accepts only defined department types", () => {
    expect(department.safeParse({ name: "Education", type: "EDUCATION" }).success).toBe(true);
    expect(department.safeParse({ name: "Unknown", type: "ATTENDANCE" }).success).toBe(false);
  });

  it("requires the intended admin or staff role when creating staff", () => {
    const userId = "9f1fb049-ace3-4f4f-9f2d-2fb9fce9587b";
    expect(
      CreateDepartmentAdminSchema.safeParse({
        userId,
        departmentId: 1,
        role: "ADMIN",
      }).success,
    ).toBe(true);
    expect(
      CreateDepartmentAdminSchema.safeParse({
        userId,
        departmentId: 1,
        role: "STAFF",
      }).success,
    ).toBe(false);
    expect(
      CreateDepartmentStaffSchema.safeParse({
        userId,
        departmentId: 1,
        role: "STAFF",
      }).success,
    ).toBe(true);
  });

  it("rejects empty department and staff updates", () => {
    expect(UpdateDepartmentSchema.safeParse({}).success).toBe(false);
    expect(UpdateStaffSchema.safeParse({}).success).toBe(false);
  });
});