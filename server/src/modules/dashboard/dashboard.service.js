import { Prisma } from "@prisma/client";
import { prisma } from "../../config/database.js";
import { ApiError } from "../../utils/ApiError.js";
import {
  calendarDate,
  addDays,
  policies,
  estimatedFine,
  overdueDays,
  fineEligibility,
} from "../../utils/circulation.js";
import {
  reportRange,
  fineTotals,
  money,
  activeFineEstimate,
} from "../../utils/analytics.js";
export async function activity(q) {
  const range = reportRange(q);
  const rows = await prisma.$queryRaw(
    Prisma.sql`SELECT to_char(day,'YYYY-MM-DD') AS date,SUM(issued)::int AS issued,SUM(returned)::int AS returned FROM (SELECT (("issuedAt" AT TIME ZONE 'UTC') AT TIME ZONE 'Asia/Kolkata')::date AS day,1 AS issued,0 AS returned FROM "Loan" WHERE "issuedAt">=${range.start} AND "issuedAt"<${range.end} UNION ALL SELECT (("returnedAt" AT TIME ZONE 'UTC') AT TIME ZONE 'Asia/Kolkata')::date AS day,0,1 FROM "Loan" WHERE "returnedAt">=${range.start} AND "returnedAt"<${range.end}) events GROUP BY day ORDER BY day`,
  );
  const weekly = new Map(),
    monthly = new Map();
  for (const row of rows) {
    const d = new Date(row.date);
    const monday = addDays(d, -((d.getUTCDay() + 6) % 7))
      .toISOString()
      .slice(0, 10);
    for (const [map, key] of [
      [weekly, monday],
      [monthly, row.date.slice(0, 7)],
    ]) {
      const item = map.get(key) || { period: key, issued: 0, returned: 0 };
      item.issued += row.issued;
      item.returned += row.returned;
      map.set(key, item);
    }
  }
  return {
    range: { from: range.from, to: range.to },
    daily: rows,
    weekly: [...weekly.values()],
    monthly: [...monthly.values()],
  };
}
export async function popular(q) {
  const range = reportRange(q);
  const items = await prisma.$queryRaw(
    Prisma.sql`SELECT b.id,b.title,b.author,COUNT(*)::int AS "borrowCount" FROM "Loan" l JOIN "BookCopy" c ON c.id=l."bookCopyId" JOIN "Book" b ON b.id=c."bookId" WHERE l."issuedAt">=${range.start} AND l."issuedAt"<${range.end} GROUP BY b.id,b.title,b.author ORDER BY COUNT(*) DESC,b.title LIMIT ${q.limit}`,
  );
  return { range: { from: range.from, to: range.to }, items };
}
export async function admin(q) {
  const today = calendarDate();
  const r = reportRange({
    from: today.toISOString().slice(0, 10),
    to: today.toISOString().slice(0, 10),
  });
  const [
    students,
    books,
    distribution,
    active,
    overdue,
    issued,
    returned,
    fines,
    collected,
    recent,
    estimate,
    trend,
    popularBooks,
  ] = await Promise.all([
    prisma.user.groupBy({
      by: ["status"],
      where: { role: "STUDENT" },
      _count: { _all: true },
    }),
    prisma.book.count(),
    prisma.bookCopy.groupBy({ by: ["status"], _count: { _all: true } }),
    prisma.loan.count({ where: { status: "ACTIVE" } }),
    prisma.loan.count({ where: { status: "ACTIVE", dueDate: { lt: today } } }),
    prisma.loan.count({ where: { issuedAt: { gte: r.start, lt: r.end } } }),
    prisma.loan.count({ where: { returnedAt: { gte: r.start, lt: r.end } } }),
    prisma.fine.aggregate({
      _sum: { amount: true, paidAmount: true, waivedAmount: true },
    }),
    prisma.finePayment.aggregate({ _sum: { amount: true } }),
    prisma.loan.findMany({
      take: q.limit,
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        status: true,
        issuedAt: true,
        dueDate: true,
        returnedAt: true,
        student: {
          select: { enrollmentNumber: true, user: { select: { name: true } } },
        },
        bookCopy: {
          select: { accessionNumber: true, book: { select: { title: true } } },
        },
      },
    }),
    activeFineEstimate(),
    activity(q),
    popular(q),
  ]);
  return {
    students: {
      total: students.reduce((a, v) => a + v._count._all, 0),
      active: students.find((v) => v.status === "ACTIVE")?._count._all || 0,
      suspended:
        students.find((v) => v.status === "SUSPENDED")?._count._all || 0,
    },
    books: {
      totalUnique: books,
      totalCopies: distribution.reduce((a, v) => a + v._count._all, 0),
    },
    inventoryDistribution: Object.fromEntries(
      Object.values(
        Prisma.BookCopyStatus || {
          AVAILABLE: "AVAILABLE",
          BORROWED: "BORROWED",
          RESERVED: "RESERVED",
          DAMAGED: "DAMAGED",
          LOST: "LOST",
          MAINTENANCE: "MAINTENANCE",
          WITHDRAWN: "WITHDRAWN",
        },
      ).map((status) => [
        status,
        distribution.find((v) => v.status === status)?._count._all || 0,
      ]),
    ),
    loans: { active, overdue, issuedToday: issued, returnedToday: returned },
    fines: {
      ...fineTotals(fines._sum),
      totalCollected: money(collected._sum.amount),
      estimatedActiveOverdue: estimate,
    },
    recentTransactions: recent,
    activity: trend,
    popularBooks: popularBooks.items,
  };
}
export async function student(userId) {
  const profile = await prisma.studentProfile.findUnique({
    where: { userId },
    select: {
      id: true,
      enrollmentNumber: true,
      department: true,
      course: true,
      semester: true,
      academicYear: true,
      phone: true,
      admissionDate: true,
      user: {
        select: {
          id: true,
          name: true,
          email: true,
          status: true,
          mustChangePassword: true,
        },
      },
    },
  });
  if (!profile)
    throw new ApiError(404, "Student profile not found", "STUDENT_NOT_FOUND");
  const s = await policies(prisma),
    today = calendarDate(),
    where = { studentId: profile.id };
  const [
    active,
    dueToday,
    dueSoon,
    overdue,
    returned,
    current,
    history,
    sums,
    estimate,
    unread,
    notifications,
  ] = await Promise.all([
    prisma.loan.count({ where: { ...where, status: "ACTIVE" } }),
    prisma.loan.count({
      where: { ...where, status: "ACTIVE", dueDate: today },
    }),
    prisma.loan.count({
      where: {
        ...where,
        status: "ACTIVE",
        dueDate: { gt: today, lte: addDays(today, 7) },
      },
    }),
    prisma.loan.count({
      where: { ...where, status: "ACTIVE", dueDate: { lt: today } },
    }),
    prisma.loan.count({ where: { ...where, status: "RETURNED" } }),
    prisma.loan.findMany({
      where: { ...where, status: "ACTIVE" },
      take: 100,
      orderBy: { dueDate: "asc" },
      select: {
        id: true,
        issuedAt: true,
        dueDate: true,
        status: true,
        renewalCount: true,
        fineRatePerDay: true,
        bookCopy: {
          select: {
            accessionNumber: true,
            book: { select: { id: true, title: true, author: true } },
          },
        },
      },
    }),
    prisma.loan.findMany({
      where,
      take: 10,
      orderBy: { issuedAt: "desc" },
      select: {
        id: true,
        status: true,
        issuedAt: true,
        returnedAt: true,
        dueDate: true,
        bookCopy: { select: { book: { select: { id: true, title: true } } } },
      },
    }),
    prisma.fine.aggregate({
      where,
      _sum: { amount: true, paidAmount: true, waivedAmount: true },
    }),
    activeFineEstimate(userId),
    prisma.notification.count({ where: { userId, isRead: false } }),
    prisma.notification.findMany({
      where: { userId },
      take: 10,
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        title: true,
        message: true,
        type: true,
        isRead: true,
        createdAt: true,
      },
    }),
  ]);
  const reasons = [];
  if (profile.user.status !== "ACTIVE") reasons.push("ACCOUNT_INACTIVE");
  if (profile.user.mustChangePassword) reasons.push("PASSWORD_CHANGE_REQUIRED");
  if (active >= s.maxBorrowLimit) reasons.push("BORROW_LIMIT");
  if (s.blockOnOverdueLoans && overdue) reasons.push("OVERDUE_RESTRICTION");
  try {
    await fineEligibility(prisma, profile.id, s);
  } catch (e) {
    if (e.code === "FINE_RESTRICTION") reasons.push(e.code);
    else throw e;
  }
  return {
    profile,
    borrowing: {
      active,
      maxBorrowLimit: s.maxBorrowLimit,
      remainingCapacity: Math.max(0, s.maxBorrowLimit - active),
      dueToday,
      dueWithinSevenDays: dueSoon,
      overdue,
      totalReturned: returned,
      eligible: reasons.length === 0,
      reasons,
    },
    fines: { ...fineTotals(sums._sum), estimatedActiveOverdue: estimate },
    currentLoans: current.map((l) => ({
      ...l,
      overdueDays: overdueDays(l.dueDate),
      daysRemaining: Math.max(0, Math.round((l.dueDate - today) / 86400000)),
      estimatedFine: estimatedFine(l).toFixed(2),
    })),
    currentLoansTruncated: active > 100,
    recentHistory: history,
    notifications: { unreadCount: unread, recent: notifications },
  };
}
