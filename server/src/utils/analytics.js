import { Prisma } from "@prisma/client";
import { z } from "zod";
import { prisma } from "../config/database.js";
import { calendarDate, addDays } from "./circulation.js";

export const dateOnly = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine(
    (v) =>
      !Number.isNaN(Date.parse(v)) &&
      new Date(v).toISOString().slice(0, 10) === v,
    "Invalid calendar date",
  );
export const rangeFields = {
  from: dateOnly.optional(),
  to: dateOnly.optional(),
};
export function rangeValid(q) {
  if ([q.from, q.to].some((v) => v && !dateOnly.safeParse(v).success))
    return false;
  const r = reportRange(q);
  return r.days >= 1 && r.days <= 366;
}
export function reportRange(q = {}, now = new Date()) {
  const endDate = q.to ? new Date(q.to) : calendarDate(now);
  const startDate = q.from ? new Date(q.from) : addDays(endDate, -30);
  // Prisma timestamps are stored in UTC; midnight Kolkata is 18:30 UTC the previous day.
  return {
    from: startDate.toISOString().slice(0, 10),
    to: endDate.toISOString().slice(0, 10),
    days: (endDate - startDate) / 86400000 + 1,
    start: new Date(startDate.getTime() - 19800000),
    end: new Date(addDays(endDate, 1).getTime() - 19800000),
  };
}
export const paginationFields = {
  page: z.coerce.number().int().min(1).max(1000000).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
};
export const money = (v) => new Prisma.Decimal(v || 0).toFixed(2);
export function fineTotals(sum) {
  return {
    amount: money(sum.amount),
    paidAmount: money(sum.paidAmount),
    waivedAmount: money(sum.waivedAmount),
    outstanding: money(
      new Prisma.Decimal(sum.amount || 0)
        .minus(sum.paidAmount || 0)
        .minus(sum.waivedAmount || 0),
    ),
  };
}
export async function activeFineEstimate(userId) {
  const filter = userId
    ? Prisma.sql`AND s."userId" = ${userId}::uuid`
    : Prisma.empty;
  const [row] = await prisma.$queryRaw(
    Prisma.sql`SELECT COALESCE(SUM(GREATEST(0, ${calendarDate()}::date - l."dueDate") * l."fineRatePerDay"),0) AS amount FROM "Loan" l JOIN "StudentProfile" s ON s.id=l."studentId" WHERE l.status='ACTIVE' ${filter}`,
  );
  return money(row.amount);
}
export function pageInfo(q, total) {
  return {
    page: q.page,
    limit: q.limit,
    total,
    totalPages: Math.ceil(total / q.limit),
  };
}
