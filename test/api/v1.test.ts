import { describe, expect, it } from "vitest";
import request from "supertest";
import app from "../../src/app.js";

describe("V1 API contract", () => {
  it("serves the versioned health endpoint", async () => {
    const response = await request(app).get("/api/v1/health");
    expect(response.status).toBe(200);
    expect(response.body).toEqual({ status: "ok", version: "v1" });
  });

  it.each([
    ["auth/profile", "GET", "/api/v1/auth/me"],
    ["departments", "GET", "/api/v1/departments"],
    ["students", "GET", "/api/v1/students"],
    ["courses", "GET", "/api/v1/classes/course"],
    ["Mezmur management", "POST", "/api/v1/mezmurs/categories"],
    ["library", "GET", "/api/v1/library/categories"],
    ["announcements", "GET", "/api/v1/announcements"],
    ["sessions", "GET", "/api/v1/attendance/sessions"],
    ["attendance report", "GET", "/api/v1/attendance/reports/absences"],
    ["duties", "GET", "/api/v1/duties"],
    ["duty class options", "GET", "/api/v1/duties/config/classes"],
    ["events", "GET", "/api/v1/events"],
    ["finance", "GET", "/api/v1/finance/obligations"],
    ["finance exemption list", "GET", "/api/v1/finance/exemptions"],
    ["finance exemption approval", "POST", "/api/v1/finance/exemptions"],
  ])("mounts the %s route and requires authentication", async (_label, method, url) => {
    const response =
      method === "GET"
        ? await request(app).get(url)
        : await request(app).post(url);
    expect(response.status).toBe(401);
  });

  it("does not expose the unversioned health route", async () => {
    const response = await request(app).get("/health");
    expect(response.status).toBe(404);
  });
});
