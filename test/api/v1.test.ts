import { describe, expect, it } from "vitest";
import request from "supertest";
import app from "../../src/app.js";

describe("API v1", () => {
  it("serves the health endpoint under /api/v1", async () => {
    const response = await request(app).get("/api/v1/health");
    expect(response.status).toBe(200);
    expect(response.body).toEqual({ status: "ok", version: "v1" });
  });
});
