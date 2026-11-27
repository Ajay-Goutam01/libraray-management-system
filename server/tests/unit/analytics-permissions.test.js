import express from "express";
import request from "supertest";
import { it, expect, vi } from "vitest";
vi.mock("../../src/modules/dashboard/dashboard.service.js", () => ({
  admin: vi.fn(async () => ({ students: { total: 1 } })),
  activity: vi.fn(async () => ({ daily: [] })),
  popular: vi.fn(async () => ({ items: [] })),
  student: vi.fn(async (id) => ({ owner: id })),
}));
vi.mock("../../src/modules/settings/settings.service.js", () => ({
  getSettings: vi.fn(async () => ({})),
  updateSettings: vi.fn(async () => ({})),
}));
vi.mock("../../src/modules/audit/audit.service.js", () => ({
  list: vi.fn(async () => ({ items: [] })),
  get: vi.fn(async () => ({})),
}));
import dashboard from "../../src/modules/dashboard/dashboard.routes.js";
import settings from "../../src/modules/settings/settings.routes.js";
import audit from "../../src/modules/audit/audit.routes.js";
import { errorHandler } from "../../src/middleware/errorHandler.js";
import * as dashboardService from "../../src/modules/dashboard/dashboard.service.js";
function client(role) {
  const app = express();
  app.use(express.json());
  app.use((req, _res, next) => {
    req.user = { id: "session-owner", role };
    next();
  });
  app.use(dashboard);
  app.use("/settings", settings);
  app.use("/audit-logs", audit);
  app.use(errorHandler);
  return request(app);
}
it.each(["ADMIN", "LIBRARIAN"])(
  "allows %s to read staff dashboard",
  async (role) =>
    expect((await client(role).get("/dashboard/admin")).status).toBe(200),
);
it("denies students staff metrics", async () =>
  expect((await client("STUDENT").get("/dashboard/admin")).status).toBe(403));
it("derives student dashboard identity from the session despite a spoofed query", async () => {
  const r = await client("STUDENT").get("/me/dashboard?userId=someone-else");
  expect(r.status).toBe(200);
  expect(r.body.data.owner).toBe("session-owner");
  expect(dashboardService.student).toHaveBeenCalledWith("session-owner");
});
it("does not give staff a student dashboard", async () =>
  expect((await client("ADMIN").get("/me/dashboard")).status).toBe(403));
it.each(["LIBRARIAN", "STUDENT"])("denies %s settings mutation", async (role) =>
  expect(
    (await client(role).patch("/settings").send({ maxBorrowLimit: 7 })).status,
  ).toBe(403),
);
it("allows an admin settings mutation", async () =>
  expect(
    (await client("ADMIN").patch("/settings").send({ maxBorrowLimit: 7 }))
      .status,
  ).toBe(200));
it.each(["LIBRARIAN", "STUDENT"])("denies %s audit access", async (role) =>
  expect((await client(role).get("/audit-logs")).status).toBe(403),
);
it("allows an admin audit access", async () =>
  expect((await client("ADMIN").get("/audit-logs")).status).toBe(200));
