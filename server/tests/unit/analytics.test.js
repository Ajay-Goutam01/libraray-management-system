import { describe, it, expect, vi, beforeEach } from "vitest";
vi.mock("../../src/config/database.js", () => ({
  prisma: {
    notification: { updateMany: vi.fn(), count: vi.fn() },
    librarySettings: { findFirst: vi.fn(), update: vi.fn() },
    auditLog: { create: vi.fn() },
    $transaction: vi.fn(),
  },
}));
import { prisma } from "../../src/config/database.js";
import { reportRange, fineTotals } from "../../src/utils/analytics.js";
import { settingsSchema } from "../../src/modules/settings/settings.validation.js";
import { reportQuery } from "../../src/modules/reports/reports.validation.js";
import { notificationQuery } from "../../src/modules/notifications/notifications.validation.js";
import {
  markRead,
  unread,
} from "../../src/modules/notifications/notifications.service.js";
import { updateSettings } from "../../src/modules/settings/settings.service.js";
import { csvCell, toCsv } from "../../src/modules/reports/reports.service.js";
describe("analytics and policies", () => {
  beforeEach(() => vi.clearAllMocks());
  it("uses inclusive Kolkata dates across a UTC year boundary", () => {
    const r = reportRange({ from: "2026-12-31", to: "2027-01-01" });
    expect(r.days).toBe(2);
    expect(r.start.toISOString()).toBe("2026-12-30T18:30:00.000Z");
    expect(r.end.toISOString()).toBe("2027-01-01T18:30:00.000Z");
  });
  it("defaults the report end to the current Kolkata day", () => {
    const r = reportRange({}, new Date("2026-11-26T19:00:00Z"));
    expect(r.to).toBe("2026-11-27");
    expect(r.days).toBe(31);
  });
  it.each([
    { from: "2026-02-30" },
    { from: "not-a-date" },
    { from: "2026-02-02", to: "2026-02-01" },
    { from: "2024-01-01", to: "2026-01-01" },
    { limit: "101" },
    { semester: "0" },
    { categoryId: "wrong" },
    { loanStatus: "OVERDUE" },
    { format: "xlsx" },
    { unexpected: "x" },
  ])("rejects invalid report filters %j", (q) =>
    expect(reportQuery.safeParse(q).success).toBe(false),
  );
  it("validates report bounds and coerces pagination", () =>
    expect(
      reportQuery.parse({
        from: "2026-01-01",
        to: "2026-12-31",
        limit: "100",
        page: "2",
      }),
    ).toMatchObject({ limit: 100, page: 2, format: "json" }));
  it("computes Decimal totals without binary floating point loss", () =>
    expect(
      fineTotals({ amount: "0.30", paidAmount: "0.10", waivedAmount: "0.05" }),
    ).toEqual({
      amount: "0.30",
      paidAmount: "0.10",
      waivedAmount: "0.05",
      outstanding: "0.15",
    }));
  it("handles empty financial aggregates", () =>
    expect(fineTotals({})).toEqual({
      amount: "0.00",
      paidAmount: "0.00",
      waivedAmount: "0.00",
      outstanding: "0.00",
    }));
  it.each([
    {},
    { finePerDay: "-1" },
    { finePerDay: 5 },
    { maxBorrowLimit: 0 },
    { maxBorrowLimit: 101 },
    { blockOnUnpaidFines: "false" },
    { maxRenewals: 21 },
    { id: "replacement" },
  ])("rejects invalid settings %j", (input) =>
    expect(settingsSchema.safeParse(input).success).toBe(false),
  );
  it("updates only the singleton settings and writes an audit in a transaction", async () => {
    prisma.$transaction.mockImplementation((fn) => fn(prisma));
    prisma.librarySettings.findFirst.mockResolvedValue({ id: "singleton" });
    prisma.librarySettings.update.mockResolvedValue({
      id: "singleton",
      finePerDay: "7.25",
    });
    await updateSettings({ finePerDay: "7.25" }, "actor");
    expect(prisma.librarySettings.update).toHaveBeenCalledWith({
      where: { id: "singleton" },
      data: { finePerDay: "7.25" },
    });
    expect(prisma.auditLog.create).toHaveBeenCalledWith({
      data: {
        actorId: "actor",
        action: "SETTINGS_UPDATED",
        entityType: "LibrarySettings",
        entityId: "singleton",
      },
    });
    expect(prisma.$transaction.mock.calls[0][1].isolationLevel).toBe(
      "Serializable",
    );
  });
  it("scopes notification mutations to their authenticated owner", async () => {
    prisma.notification.updateMany.mockResolvedValue({ count: 1 });
    await markRead("owner", "notification");
    expect(prisma.notification.updateMany).toHaveBeenCalledWith({
      where: { userId: "owner", id: "notification" },
      data: { isRead: true },
    });
  });
  it("does not disclose a notification owned by another user", async () => {
    prisma.notification.updateMany.mockResolvedValue({ count: 0 });
    await expect(markRead("other", "notification")).rejects.toMatchObject({
      statusCode: 404,
    });
  });
  it("scopes read-all and unread count to the owner", async () => {
    prisma.notification.updateMany.mockResolvedValue({ count: 2 });
    await markRead("owner");
    await unread("owner");
    expect(prisma.notification.updateMany.mock.calls[0][0].where).toEqual({
      userId: "owner",
    });
    expect(prisma.notification.count).toHaveBeenCalledWith({
      where: { userId: "owner", isRead: false },
    });
  });
  it("rejects notification filter spoofing and invalid booleans", () => {
    expect(notificationQuery.safeParse({ userId: "someone" }).success).toBe(
      false,
    );
    expect(notificationQuery.safeParse({ isRead: "maybe" }).success).toBe(
      false,
    );
  });
  it("escapes spreadsheet formula injection and embedded CSV characters", () => {
    for (const value of [
      "=1+2",
      "+SUM(A1)",
      "@SUM(A1)",
      "-1+1",
      "  =1",
      "\tformula",
    ])
      expect(csvCell(value)).toMatch(/^"'/);
    expect(toCsv([{ title: 'a,"b"\nc' }])).toBe('"title"\r\n"a,""b""\nc"');
  });
});
