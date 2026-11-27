// Live HTTP checks against demo-v1 records only. Never prints cookies or credentials.
import { readFile } from "node:fs/promises";
import { createHash } from "node:crypto";
process.env.LOG_LEVEL = "silent";
const [{ default: app }, { env }, { prisma }] = await Promise.all([
  import("../src/app.js"),
  import("../src/config/env.js"),
  import("../src/config/database.js"),
]);
const results = [];
let server;
let base;
function check(name, ok) {
  results.push({ name, passed: !!ok });
  if (!ok) throw new Error(name);
}
function client() {
  const cookies = new Map();
  let csrf;
  return {
    async request(path, { method = "GET", body, status = 200 } = {}) {
      const response = await fetch(base + path, {
        method,
        headers: {
          cookie: [...cookies].map(([k, v]) => `${k}=${v}`).join("; "),
          ...(body ? { "content-type": "application/json" } : {}),
          ...(csrf ? { "x-csrf-token": csrf } : {}),
        },
        body: body ? JSON.stringify(body) : undefined,
        signal: AbortSignal.timeout(90000),
      });
      for (const c of response.headers.getSetCookie()) {
        const pair = c.split(";")[0],
          i = pair.indexOf("=");
        cookies.set(pair.slice(0, i), pair.slice(i + 1));
      }
      const raw = await response.text();
      let value;
      try {
        value = JSON.parse(raw);
      } catch {
        value = raw;
      }
      check(`${method} ${path} -> ${status}`, response.status === status);
      if (typeof value === "object" && !path.endsWith("api-docs.json"))
        check(
          `safe response ${path}`,
          !/(passwordHash|refreshTokenHash|previousTokenHash|JWT_ACCESS_SECRET|DATABASE_URL)/.test(
            raw,
          ),
        );
      return value;
    },
    async login(path, body) {
      csrf = (await this.request("/api/v1/auth/csrf")).data.csrfToken;
      await this.request(path, { method: "POST", body });
      csrf = (await this.request("/api/v1/auth/csrf")).data.csrfToken;
    },
    async logout() {
      await this.request("/api/v1/auth/logout", { method: "POST" });
    },
  };
}
const seedId = (key) => {
  const h = createHash("sha256").update(`library-demo-v1:${key}`).digest("hex");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-a${h.slice(17, 20)}-${h.slice(20, 32)}`;
};
const admin = client(),
  student = client();
let adminLogged = false,
  studentLogged = false;
try {
  const credentials = JSON.parse(
    await readFile(
      new URL("../.local/demo-credentials.json", import.meta.url),
      "utf8",
    ),
  );
  await prisma.$connect();
  server = await new Promise((resolve) => {
    const s = app.listen(0, "127.0.0.1", () => resolve(s));
  });
  base = `http://127.0.0.1:${server.address().port}`;
  await client().request("/api/v1/dashboard/admin", { status: 401 });
  await admin.login("/api/v1/auth/admin/login", {
    email: env.ADMIN_EMAIL,
    password: env.ADMIN_PASSWORD,
  });
  adminLogged = true;
  const dashboard = (await admin.request("/api/v1/dashboard/admin")).data;
  const [students, copies, loanCount] = await Promise.all([
    prisma.user.count({ where: { role: "STUDENT" } }),
    prisma.bookCopy.count(),
    prisma.loan.count({ where: { status: "ACTIVE" } }),
  ]);
  check(
    "dashboard matches database counts",
    dashboard.students.total === students &&
      dashboard.books.totalCopies === copies &&
      dashboard.loans.active === loanCount,
  );
  check(
    "dashboard separates money estimates",
    typeof dashboard.fines.estimatedActiveOverdue === "string" &&
      typeof dashboard.fines.outstanding === "string",
  );
  await admin.request("/api/v1/dashboard/admin/activity");
  await admin.request("/api/v1/dashboard/admin/popular-books?limit=5");
  await admin.request("/api/v1/dashboard/admin?from=invalid", { status: 400 });
  const settings = (await admin.request("/api/v1/settings")).data;
  check("singleton settings exists", !!settings.id);
  for (const name of ["loans", "overdue", "fines", "inventory", "students"]) {
    const report = (await admin.request(`/api/v1/reports/${name}?limit=5`))
      .data;
    check(
      `bounded ${name} report`,
      report.items.length <= 5 && report.pagination.limit === 5,
    );
  }
  const csv = await admin.request("/api/v1/reports/loans?format=csv&limit=3");
  check("CSV export available", typeof csv === "string" && csv.startsWith('"'));
  const audits = (await admin.request("/api/v1/audit-logs?limit=5")).data;
  check(
    "audit metadata excluded",
    audits.items.every((row) => !("metadata" in row)),
  );
  if (audits.items.length)
    await admin.request(`/api/v1/audit-logs/${audits.items[0].id}`);
  const docs = await client().request("/api-docs.json");
  check("OpenAPI available", docs.openapi === "3.0.3");
  await client().request("/api-docs/");
  await student.login("/api/v1/auth/student/login", {
    identifier: "DEMO-V1-0001",
    password: credentials.studentPassword,
  });
  studentLogged = true;
  const personal = (
    await student.request("/api/v1/me/dashboard?userId=someone-else")
  ).data;
  check(
    "dashboard owned by session",
    personal.profile.enrollmentNumber === "DEMO-V1-0001",
  );
  check(
    "seed active loan present",
    personal.borrowing.active > 0 && personal.currentLoans.length > 0,
  );
  await student.request("/api/v1/me/notifications?limit=5");
  await student.request("/api/v1/me/notifications/unread-count");
  await student.request(`/api/v1/me/notifications/${seedId("notice-0")}/read`, {
    method: "PATCH",
  });
  await student.request(`/api/v1/me/notifications/${seedId("notice-1")}/read`, {
    method: "PATCH",
    status: 404,
  });
  await student.request("/api/v1/me/notifications/read-all", {
    method: "PATCH",
  });
  for (const path of [
    "/dashboard/admin",
    "/settings",
    "/reports/loans",
    "/audit-logs",
  ])
    await student.request("/api/v1" + path, { status: 403 });
  await student.request("/api/v1/settings", {
    method: "PATCH",
    body: { maxBorrowLimit: 7 },
    status: 403,
  });
  const after = await prisma.librarySettings.findUnique({
    where: { id: settings.id },
  });
  check(
    "real settings unchanged",
    JSON.stringify(after) === JSON.stringify(settings),
  );
  await student.logout();
  studentLogged = false;
  await student.request("/api/v1/me/dashboard", { status: 401 });
  await admin.logout();
  adminLogged = false;
  const [seedUsers, seedBooks, seedCopies, seedLoans] = await Promise.all([
    prisma.user.count({
      where: {
        id: { in: Array.from({ length: 52 }, (_, i) => seedId(`user-${i}`)) },
      },
    }),
    prisma.book.count({
      where: {
        id: { in: Array.from({ length: 100 }, (_, i) => seedId(`book-${i}`)) },
      },
    }),
    prisma.bookCopy.count({
      where: { accessionNumber: { startsWith: "DEMO-V1-COPY-" } },
    }),
    prisma.loan.count({
      where: {
        id: { in: Array.from({ length: 55 }, (_, i) => seedId(`loan-${i}`)) },
      },
    }),
  ]);
  check(
    "demo record counts match",
    seedUsers === 52 &&
      seedBooks === 100 &&
      seedCopies === 300 &&
      seedLoans === 55,
  );
  console.log(
    JSON.stringify({
      status: "passed",
      checks: results.length,
      seed: {
        users: seedUsers,
        books: seedBooks,
        copies: seedCopies,
        loans: seedLoans,
      },
      settingsModified: false,
    }),
  );
} catch (e) {
  console.error(
    JSON.stringify({
      status: "failed",
      passed: results.filter((r) => r.passed).length,
      failedCheck:
        results.find((r) => !r.passed)?.name || "database or setup unavailable",
      errorCode: e.code || e.errorCode || e.name,
    }),
  );
  process.exitCode = 1;
} finally {
  for (const [c, logged] of [
    [admin, adminLogged],
    [student, studentLogged],
  ])
    if (logged)
      try {
        await c.logout();
      } catch {
        /* server is always closed below */
      }
  if (server) {
    server.closeAllConnections();
    await new Promise((resolve) => server.close(resolve));
  }
  await prisma.$disconnect();
}
