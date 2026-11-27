import { prisma } from "../../config/database.js";
import {
  calendarDate,
  estimatedFine,
  overdueDays,
} from "../../utils/circulation.js";
import { reportRange, pageInfo, fineTotals } from "../../utils/analytics.js";
const userSelect = { id: true, name: true, email: true, status: true };
export async function report(kind, q) {
  const range = reportRange(q);
  const student = {
    ...(q.department ? { department: q.department } : {}),
    ...(q.semester ? { semester: q.semester } : {}),
  };
  const book = q.categoryId ? { categoryId: q.categoryId } : {};
  const contains = q.search
    ? { contains: q.search, mode: "insensitive" }
    : null;
  const interval = { gte: range.start, lt: range.end };
  let model, where, select, orderBy, summary;
  if (kind === "loans" || kind === "overdue") {
    model = prisma.loan;
    where = {
      student,
      bookCopy: { book },
      issuedAt: interval,
      ...(q.loanStatus ? { status: q.loanStatus } : {}),
      ...(kind === "overdue"
        ? { status: "ACTIVE", dueDate: { lt: calendarDate() } }
        : {}),
      ...(contains
        ? {
            OR: [
              { student: { enrollmentNumber: contains } },
              { student: { user: { name: contains } } },
              { bookCopy: { book: { title: contains } } },
              { bookCopy: { accessionNumber: contains } },
            ],
          }
        : {}),
    };
    select = {
      id: true,
      status: true,
      issuedAt: true,
      dueDate: true,
      returnedAt: true,
      renewalCount: true,
      fineRatePerDay: true,
      student: {
        select: {
          id: true,
          enrollmentNumber: true,
          department: true,
          semester: true,
          user: { select: userSelect },
        },
      },
      bookCopy: {
        select: {
          id: true,
          accessionNumber: true,
          book: {
            select: { id: true, title: true, author: true, categoryId: true },
          },
        },
      },
    };
    orderBy = { issuedAt: "desc" };
  } else if (kind === "fines") {
    model = prisma.fine;
    where = {
      student,
      loan: { bookCopy: { book } },
      createdAt: interval,
      ...(q.fineStatus ? { status: q.fineStatus } : {}),
      ...(contains
        ? {
            OR: [
              { student: { enrollmentNumber: contains } },
              { student: { user: { name: contains } } },
              { loan: { bookCopy: { book: { title: contains } } } },
            ],
          }
        : {}),
    };
    select = {
      id: true,
      loanId: true,
      amount: true,
      paidAmount: true,
      waivedAmount: true,
      status: true,
      createdAt: true,
      paidAt: true,
      student: {
        select: {
          enrollmentNumber: true,
          department: true,
          user: { select: userSelect },
        },
      },
    };
    orderBy = { createdAt: "desc" };
  } else if (kind === "inventory") {
    model = prisma.bookCopy;
    where = {
      book,
      createdAt: interval,
      ...(q.inventoryStatus ? { status: q.inventoryStatus } : {}),
      ...(contains
        ? {
            OR: [
              { accessionNumber: contains },
              { barcode: contains },
              { book: { title: contains } },
            ],
          }
        : {}),
    };
    select = {
      id: true,
      accessionNumber: true,
      barcode: true,
      status: true,
      condition: true,
      acquiredAt: true,
      createdAt: true,
      book: {
        select: {
          id: true,
          title: true,
          author: true,
          categoryId: true,
          shelfLocation: true,
        },
      },
    };
    orderBy = { createdAt: "desc" };
  } else {
    model = prisma.studentProfile;
    where = {
      ...student,
      createdAt: interval,
      user: {
        role: "STUDENT",
        ...(q.studentStatus ? { status: q.studentStatus } : {}),
      },
      ...(contains
        ? {
            OR: [
              { enrollmentNumber: contains },
              { user: { name: contains } },
              { user: { email: contains } },
            ],
          }
        : {}),
    };
    select = {
      id: true,
      enrollmentNumber: true,
      department: true,
      course: true,
      semester: true,
      academicYear: true,
      admissionDate: true,
      user: { select: userSelect },
    };
    orderBy = { createdAt: "desc" };
  }
  const [items, total] = await prisma.$transaction([
    model.findMany({
      where,
      select,
      skip: (q.page - 1) * q.limit,
      take: q.limit,
      orderBy,
    }),
    model.count({ where }),
  ]);
  if (kind === "fines")
    summary = fineTotals(
      (
        await prisma.fine.aggregate({
          where,
          _sum: { amount: true, paidAmount: true, waivedAmount: true },
        })
      )._sum,
    );
  else if (kind === "loans" || kind === "overdue")
    summary = {
      byStatus: (
        await prisma.loan.groupBy({
          by: ["status"],
          where,
          _count: { _all: true },
        })
      ).map((v) => ({ status: v.status, count: v._count._all })),
    };
  else if (kind === "inventory")
    summary = {
      byStatus: (
        await prisma.bookCopy.groupBy({
          by: ["status"],
          where,
          _count: { _all: true },
        })
      ).map((v) => ({ status: v.status, count: v._count._all })),
    };
  else
    summary = {
      byDepartment: (
        await prisma.studentProfile.groupBy({
          by: ["department"],
          where,
          _count: { _all: true },
          orderBy: { department: "asc" },
          take: 100,
        })
      ).map((v) => ({ department: v.department, count: v._count._all })),
      departmentGroupsLimitedTo: 100,
    };
  return {
    range: { from: range.from, to: range.to },
    summary: { total, ...summary },
    items:
      kind === "loans" || kind === "overdue"
        ? items.map((l) => ({
            ...l,
            overdueDays: l.status === "ACTIVE" ? overdueDays(l.dueDate) : 0,
            estimatedFine:
              l.status === "ACTIVE" ? estimatedFine(l).toFixed(2) : "0.00",
          }))
        : items,
    pagination: pageInfo(q, total),
  };
}
export function csvCell(value) {
  let s =
    value == null
      ? ""
      : typeof value === "object"
        ? JSON.stringify(value)
        : String(value);
  if (/^[\s]*[=+@-]/.test(s) || /^[\t\r\n]/.test(s)) s = "'" + s;
  return '"' + s.replaceAll('"', '""') + '"';
}
export function toCsv(items) {
  if (!items.length) return "";
  const keys = Object.keys(items[0]);
  return [
    keys.map(csvCell).join(","),
    ...items.map((v) => keys.map((k) => csvCell(v[k])).join(",")),
  ].join("\r\n");
}
