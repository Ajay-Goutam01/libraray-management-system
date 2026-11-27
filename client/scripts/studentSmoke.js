import { chromium } from "@playwright/test";
import assert from "node:assert/strict";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const credentials = JSON.parse(
  await readFile(
    new URL("../../server/.local/demo-credentials.json", import.meta.url),
    "utf8",
  ),
);
const screenshots = new URL("../../docs/screenshots/phase-9/", import.meta.url);
const output = new URL("../artifacts/student-smoke.json", import.meta.url);
const base = "http://localhost:5173";
const checks = [];
const contexts = [];
const errors = [];
let stage = "startup";
let browser;

async function prepareOverdueStudent() {
  process.env.LOG_LEVEL = "silent";
  const { env } = await import("../../server/src/config/env.js");
  assert.equal(env.NODE_ENV, "development");
  const { prisma } = await import("../../server/src/config/database.js");
  const { calendarDate } =
    await import("../../server/src/utils/circulation.js");
  try {
    const overdue = await prisma.studentProfile.findMany({
      where: {
        enrollmentNumber: { startsWith: "DEMO-V1-" },
        user: {
          role: "STUDENT",
          status: "ACTIVE",
          mustChangePassword: false,
          email: { startsWith: "demo.student", endsWith: "@example.invalid" },
        },
        loans: {
          some: {
            status: "ACTIVE",
            dueDate: { lt: calendarDate() },
            bookCopy: { accessionNumber: { startsWith: "DEMO-V1-COPY-" } },
          },
        },
      },
      orderBy: { enrollmentNumber: "asc" },
      take: 1,
      select: {
        userId: true,
        enrollmentNumber: true,
        user: { select: { email: true } },
      },
    });
    const fixture = overdue[0];
    assert(fixture && /^DEMO-V1-00\d{2}$/.test(fixture.enrollmentNumber));
    const number = fixture.enrollmentNumber.slice(-4);
    assert.equal(
      fixture.user.email,
      `demo.student${number.slice(-2)}@example.invalid`,
    );
    const count = await prisma.notification.count({
      where: { userId: fixture.userId, isRead: false },
    });
    if (count < 2) {
      await prisma.notification.createMany({
        data: Array.from({ length: 2 - count }, (_, index) => ({
          userId: fixture.userId,
          type: "GENERAL",
          title: `Demo library update ${index + 1}`,
          message: "Sample notification for the student portal verification.",
        })),
      });
    }
    return number;
  } finally {
    await prisma.$disconnect();
  }
}

async function step(name, run) {
  stage = name;
  await run();
  checks.push(name);
  console.log(JSON.stringify({ check: name, passed: true }));
}

async function get(context, path, params) {
  const response = await context.request.get(base + "/api/v1" + path, {
    params,
  });
  assert.equal(response.status(), 200);
  return (await response.json()).data;
}

async function logout(context) {
  const { csrfToken } = await get(context, "/auth/csrf");
  return context.request.post(base + "/api/v1/auth/logout", {
    headers: { Origin: base, "X-CSRF-Token": csrfToken },
  });
}

async function context(options = {}) {
  const result = await browser.newContext({
    viewport: { width: 1440, height: 1000 },
    ...options,
  });
  contexts.push(result);
  return result;
}

async function pageFor(profile) {
  const page = await profile.newPage();
  page.setDefaultTimeout(25000);
  page.on("pageerror", (error) => errors.push(error.name));
  return page;
}

async function login(page, number) {
  await page.goto(base + "/student/login");
  await page
    .getByLabel("Email or enrollment number", { exact: true })
    .fill(`DEMO-V1-${number}`);
  await page
    .getByLabel("Password", { exact: true })
    .fill(credentials.studentPassword);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await page
    .getByRole("heading", { name: "My Library", exact: true })
    .waitFor();
  await page
    .getByRole("progressbar", { name: "Borrowing capacity used" })
    .waitFor();
}

async function go(page, path, title) {
  await page.goto(base + "/student" + path);
  await page.getByRole("heading", { name: title, exact: true }).waitFor();
}

async function shot(page, name) {
  await page.screenshot({
    path: fileURLToPath(new URL(name + ".png", screenshots)),
    fullPage: true,
  });
}

function responseFor(page, path, predicate = () => true) {
  return page.waitForResponse((response) => {
    const url = new URL(response.url());
    return (
      url.pathname === "/api/v1" + path &&
      predicate(url.searchParams, response.request().method())
    );
  });
}

try {
  await mkdir(screenshots, { recursive: true });
  await mkdir(new URL(".", output), { recursive: true });
  const overdueStudent = await prepareOverdueStudent();
  browser = await chromium.launch({ channel: "chrome", headless: true });
  const enrolled = await context();
  const page = await pageFor(enrolled);
  await step("Student login", async () => {
    await login(page, overdueStudent);
    const { user } = await get(enrolled, "/auth/me");
    assert.equal(user.role, "STUDENT");
    assert.equal(user.mustChangePassword, false);
  });
  await step("Dashboard shows actual capacity and overdue data", async () => {
    const data = await get(enrolled, "/me/dashboard");
    assert(data.borrowing.overdue > 0);
    assert.equal(
      await page.getByRole("progressbar").getAttribute("max"),
      String(data.borrowing.maxBorrowLimit),
    );
    await page
      .getByRole("heading", { name: `Welcome, ${data.profile.user.name}` })
      .waitFor();
    await page.getByText("Estimated overdue fines", { exact: true }).waitFor();
    await shot(page, "dashboard-desktop");
  });
  let book;
  await step(
    "Catalog search, availability, language, category and list view",
    async () => {
      const books = await get(enrolled, "/books", {
        availability: "true",
        limit: 1,
      });
      book = books.items[0];
      assert(book?.inventory.available > 0);
      await go(page, "/books", "Browse Books");
      await page.locator(".student-book-card").first().waitFor();
      await shot(page, "catalog-desktop");
      const search = responseFor(
        page,
        "/books",
        (query) => query.get("search") === book.title,
      );
      await page
        .getByRole("searchbox", { name: "Search title, author or ISBN" })
        .fill(book.title);
      assert((await search).ok());
      const availability = responseFor(
        page,
        "/books",
        (query) => query.get("availability") === "true",
      );
      await page
        .getByLabel("Availability", { exact: true })
        .selectOption("true");
      assert((await availability).ok());
      const language = responseFor(
        page,
        "/books",
        (query) => query.get("language") === book.language,
      );
      await page.getByLabel("Language", { exact: true }).fill(book.language);
      assert((await language).ok());
      await page.getByRole("button", { name: "Filter by category" }).click();
      await page
        .getByRole("searchbox", { name: "Search categories" })
        .fill(book.category.name);
      const category = responseFor(
        page,
        "/books",
        (query) => query.get("categoryId") === book.category.id,
      );
      await page
        .getByRole("dialog", { name: "Choose a category" })
        .getByRole("button")
        .filter({ hasText: book.category.name })
        .first()
        .click();
      assert((await category).ok());
      await page.getByRole("button", { name: "List view" }).click();
      await page
        .getByRole("table", { name: "Book catalog" })
        .getByRole("link", { name: book.title, exact: true })
        .waitFor();
    },
  );
  await step("Book detail opens from student catalog", async () => {
    await page
      .getByRole("table", { name: "Book catalog" })
      .getByRole("link", { name: book.title, exact: true })
      .click();
    await page
      .getByRole("heading", { name: book.title, exact: true })
      .waitFor();
    await page.getByText("Shelf location", { exact: true }).waitFor();
    await shot(page, "book-detail");
  });
  await step(
    "Current loans show server due dates and overdue estimates",
    async () => {
      await go(page, "/loans", "My Borrowed Books");
      const table = page.getByRole("table", { name: "My Borrowed Books" });
      await table.getByText("Overdue", { exact: true }).first().waitFor();
      await table
        .getByText(/days? overdue/)
        .first()
        .waitFor();
      const overdue = responseFor(
        page,
        "/me/loans",
        (query) => query.get("overdue") === "true",
      );
      await page.getByRole("checkbox", { name: "Overdue only" }).check();
      assert((await overdue).ok());
      await table
        .getByText("Currently ineligible", { exact: true })
        .first()
        .waitFor();
      await shot(page, "borrowed-books");
    },
  );
  await step(
    "Notifications show a panel, filters and synchronized read counts",
    async () => {
      await page.getByRole("button", { name: /^Open notifications/ }).click();
      await page
        .getByRole("dialog", { name: "Recent notifications" })
        .getByRole("link", { name: "All notifications" })
        .click();
      await page
        .getByRole("heading", { name: "Notifications", exact: true })
        .waitFor();
      const typed = responseFor(
        page,
        "/me/notifications",
        (query) => query.get("type") === "GENERAL",
      );
      await page.getByLabel("Type", { exact: true }).selectOption("GENERAL");
      assert((await typed).ok());
      await page.getByLabel("Type", { exact: true }).selectOption("");
      const unread = responseFor(
        page,
        "/me/notifications",
        (query) => query.get("isRead") === "false",
      );
      await page
        .getByLabel("Read state", { exact: true })
        .selectOption("false");
      assert((await unread).ok());
      const before = (await get(enrolled, "/me/notifications/unread-count"))
        .count;
      assert(before > 0);
      const marked = page.waitForResponse(
        (response) =>
          /\/me\/notifications\/[^/]+\/read$/.test(
            new URL(response.url()).pathname,
          ) && response.request().method() === "PATCH",
      );
      await page
        .getByRole("button", { name: "Mark read", exact: true })
        .first()
        .click();
      assert((await marked).ok());
      await page
        .getByRole("button", {
          name: `Open notifications, ${before - 1} unread`,
        })
        .waitFor();
      assert(before > 1);
      const all = responseFor(
        page,
        "/me/notifications/read-all",
        (_, method) => method === "PATCH",
      );
      await page.getByRole("button", { name: "Mark all as read" }).click();
      assert((await all).ok());
      await page
        .getByRole("button", { name: "Open notifications, 0 unread" })
        .waitFor();
    },
  );
  const fineAccount = await context();
  const finesPage = await pageFor(fineAccount);
  await login(finesPage, "0032");
  await step(
    "Borrowing history includes finalized fines and status filtering",
    async () => {
      await go(finesPage, "/history", "Borrowing History");
      const table = finesPage.getByRole("table", { name: "Borrowing History" });
      await table.getByText("Returned", { exact: true }).last().waitFor();
      const filtered = responseFor(
        finesPage,
        "/me/history",
        (query) => query.get("status") === "RETURNED",
      );
      await finesPage
        .getByLabel("Loan status", { exact: true })
        .selectOption("RETURNED");
      assert((await filtered).ok());
      await table.getByRole("link", { name: /^₹/ }).first().click();
      await finesPage
        .getByRole("heading", { name: "My Fines", exact: true })
        .waitFor();
      assert(new URL(finesPage.url()).searchParams.has("loanId"));
    },
  );
  await step(
    "Fine details show book, paid, waived and remaining balances",
    async () => {
      await finesPage
        .getByText("Outstanding finalized fines", { exact: true })
        .waitFor();
      await finesPage
        .getByRole("button", { name: "View fine" })
        .first()
        .click();
      const dialog = finesPage.getByRole("dialog", { name: "Fine details" });
      await dialog.getByText("Balance", { exact: true }).waitFor();
      await dialog.getByRole("button", { name: "Close dialog" }).click();
      await shot(finesPage, "fines");
    },
  );
  await step("Payment history shows method and linked book", async () => {
    await go(finesPage, "/payments", "Payment History");
    const payments = await get(fineAccount, "/me/payments");
    assert(payments.items.length > 0);
    await finesPage
      .getByRole("table", { name: "Library payments" })
      .getByRole("link", {
        name: payments.items[0].fine.loan.bookCopy.book.title,
        exact: true,
      })
      .first()
      .waitFor();
  });
  await step(
    "Profile restores on reload and keeps academic fields read-only",
    async () => {
      await go(finesPage, "/profile", "My Profile");
      await finesPage.reload();
      await finesPage.getByText("DEMO-V1-0032", { exact: true }).waitFor();
      await finesPage.getByRole("textbox", { name: "Name" }).waitFor();
      assert.equal(
        await finesPage.getByRole("textbox", { name: "Enrollment" }).count(),
        0,
      );
      await shot(finesPage, "profile");
    },
  );
  await step("Student is blocked from staff page and staff API", async () => {
    await finesPage.goto(base + "/admin");
    await finesPage
      .getByRole("heading", { name: "Access restricted" })
      .waitFor();
    assert.equal(
      (
        await fineAccount.request.get(base + "/api/v1/dashboard/admin")
      ).status(),
      403,
    );
  });
  await step(
    "Dashboard fits tablet and mobile and the mobile drawer navigates",
    async () => {
      await page.setViewportSize({ width: 768, height: 1024 });
      await go(page, "", "My Library");
      await page.getByRole("progressbar").waitFor();
      assert(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      );
      await page.setViewportSize({ width: 390, height: 844 });
      await go(page, "", "My Library");
      await page.getByRole("progressbar").waitFor();
      assert(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      );
      await shot(page, "dashboard-mobile");
      await page
        .getByRole("button", { name: "Open student navigation" })
        .click();
      const drawer = page.getByRole("dialog", { name: "Student navigation" });
      await drawer.getByRole("link", { name: "Browse Books" }).click();
      await page.locator(".student-book-card").first().waitFor();
      assert(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      );
      await shot(page, "catalog-mobile");
    },
  );
  await step(
    "Revoke a second session and sign out the current device",
    async () => {
      const other = await context({
        userAgent: "Libra student verification secondary device",
      });
      await login(await pageFor(other), "0032");
      await go(finesPage, "/sessions", "Active Sessions");
      const table = finesPage.getByRole("table", { name: "Active sessions" });
      await table
        .getByRole("row", { name: /verification secondary device/ })
        .getByRole("button", { name: "Revoke session" })
        .click();
      const revoked = finesPage.waitForResponse(
        (response) =>
          response.request().method() === "DELETE" &&
          new URL(response.url()).pathname.startsWith("/api/v1/auth/sessions/"),
      );
      await finesPage
        .getByRole("button", { name: "Confirm", exact: true })
        .click();
      assert((await revoked).ok());
      await finesPage.getByRole("dialog").waitFor({ state: "hidden" });
      await table
        .getByRole("row", { name: /verification secondary device/ })
        .waitFor({ state: "detached" });
      assert.equal(
        (await other.request.get(base + "/api/v1/auth/me")).status(),
        401,
      );
      const current = table.getByRole("button", {
        name: "Sign out this device",
      });
      await current.click();
      const signedOut = responseFor(
        finesPage,
        "/auth/logout",
        (_, method) => method === "POST",
      );
      await finesPage
        .getByRole("button", { name: "Confirm", exact: true })
        .click();
      assert((await signedOut).ok());
      await finesPage.waitForURL("**/student/login");
      assert.equal(
        (await fineAccount.request.get(base + "/api/v1/auth/me")).status(),
        401,
      );
    },
  );
  await step("Sign out rejects protected navigation", async () => {
    await page.getByRole("button", { name: "Sign out", exact: true }).click();
    await page.waitForURL("**/student/login");
    await page.goto(base + "/student/history");
    await page.waitForURL("**/student/login");
    assert.equal(errors.length, 0);
  });
} catch (error) {
  console.error(JSON.stringify({ stage, error: error.name }));
  process.exitCode = 1;
} finally {
  for (const profile of contexts) {
    try {
      const result = await logout(profile);
      assert([200, 401].includes(result.status()));
    } catch {
      console.error("Could not confirm verification logout.");
      process.exitCode = 1;
    }
  }
  await browser?.close();
  const result = {
    status: process.exitCode ? "failed" : "passed",
    stage,
    checks,
    pageErrors: errors.length,
  };
  await writeFile(output, JSON.stringify(result, null, 2) + "\n");
  console.log(JSON.stringify(result));
}
