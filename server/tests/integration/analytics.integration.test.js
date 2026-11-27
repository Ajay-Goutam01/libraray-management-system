import { beforeAll, afterAll, it, expect, vi, describe } from "vitest";
import { randomUUID } from "node:crypto";
import { PrismaClient } from "@prisma/client";
import { env } from "../../src/config/env.js";
const connection = vi.hoisted(() => ({ db: null }));
vi.mock("../../src/config/database.js", () => ({
  get prisma() {
    return connection.db;
  },
}));
import { student } from "../../src/modules/dashboard/dashboard.service.js";
import { report } from "../../src/modules/reports/reports.service.js";
import { markRead } from "../../src/modules/notifications/notifications.service.js";
import { calendarDate, addDays } from "../../src/utils/circulation.js";
const actor = randomUUID(),
  user = randomUUID(),
  profile = randomUUID(),
  category = randomUUID(),
  book = randomUUID(),
  copy = randomUUID(),
  loan = randomUUID(),
  notice = randomUUID();
const identity = (value) => {
  const u = new URL(value);
  return u.hostname.replace("-pooler", "") + u.pathname;
};
describe.skipIf(!env.TEST_DATABASE_URL)(
  "analytics on a dedicated test database",
  () => {
    beforeAll(async () => {
      if (
        [env.DATABASE_URL, env.DIRECT_URL]
          .filter(Boolean)
          .some((url) => identity(url) === identity(env.TEST_DATABASE_URL))
      )
        throw new Error("TEST_DATABASE_URL must identify a separate database");
      connection.db = new PrismaClient({
        datasources: { db: { url: env.TEST_DATABASE_URL } },
      });
      const db = connection.db;
      const settings = await db.librarySettings.findFirst();
      if (!settings)
        throw new Error(
          "Migrate and bootstrap LibrarySettings in the test database first",
        );
      await db.$transaction(async (tx) => {
        await tx.user.createMany({
          data: [
            {
              id: actor,
              name: "Test actor",
              email: `${actor}@test.invalid`,
              passwordHash: "unusable",
              role: "ADMIN",
            },
            {
              id: user,
              name: "Test student",
              email: `${user}@test.invalid`,
              passwordHash: "unusable",
              role: "STUDENT",
              mustChangePassword: false,
            },
          ],
        });
        await tx.studentProfile.create({
          data: {
            id: profile,
            userId: user,
            enrollmentNumber: profile,
            department: "Integration",
            course: "Test",
            semester: 1,
            academicYear: "2026-2027",
            admissionDate: calendarDate(),
          },
        });
        await tx.category.create({ data: { id: category, name: category } });
        await tx.book.create({
          data: {
            id: book,
            title: "Integration book",
            author: "Synthetic",
            publisher: "Synthetic",
            publicationYear: 2026,
            edition: "1",
            language: "English",
            description: "Test only",
            categoryId: category,
            shelfLocation: "TEST",
          },
        });
        await tx.bookCopy.create({
          data: {
            id: copy,
            bookId: book,
            accessionNumber: copy,
            status: "BORROWED",
            condition: "GOOD",
            acquiredAt: new Date(),
          },
        });
        await tx.loan.create({
          data: {
            id: loan,
            studentId: profile,
            bookCopyId: copy,
            issuedById: actor,
            issuedAt: addDays(calendarDate(), -2),
            dueDate: addDays(calendarDate(), -1),
            fineRatePerDay: "1.25",
          },
        });
        await tx.notification.create({
          data: {
            id: notice,
            userId: user,
            title: "Test",
            message: "Test only",
            type: "GENERAL",
          },
        });
      });
    }, 60000);
    afterAll(async () => {
      const db = connection.db;
      if (!db) return;
      try {
        await db.$transaction([
          db.notification.deleteMany({ where: { id: notice } }),
          db.loan.deleteMany({ where: { id: loan } }),
          db.bookCopy.deleteMany({ where: { id: copy } }),
          db.book.deleteMany({ where: { id: book } }),
          db.category.deleteMany({ where: { id: category } }),
          db.studentProfile.deleteMany({ where: { id: profile } }),
          db.user.deleteMany({ where: { id: { in: [actor, user] } } }),
        ]);
      } finally {
        await db.$disconnect();
      }
    }, 60000);
    it("aggregates the authenticated student overdue estimate in PostgreSQL", async () => {
      const result = await student(user);
      expect(result.profile.enrollmentNumber).toBe(profile);
      expect(result.borrowing.overdue).toBe(1);
      expect(result.fines.estimatedActiveOverdue).toBe("1.25");
      expect(result.currentLoans[0].estimatedFine).toBe("1.25");
    }, 60000);
    it("filters reports and protects notification ownership in the database", async () => {
      const result = await report("overdue", {
        page: 1,
        limit: 20,
        search: profile,
      });
      expect(result.pagination.total).toBe(1);
      expect(result.items[0].id).toBe(loan);
      await expect(markRead(actor, notice)).rejects.toMatchObject({
        statusCode: 404,
      });
      expect(
        (await connection.db.notification.findUnique({ where: { id: notice } }))
          .isRead,
      ).toBe(false);
    }, 60000);
  },
);
