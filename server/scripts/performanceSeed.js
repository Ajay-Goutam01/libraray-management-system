// Opt-in, separate disposable PostgreSQL database only. Never uses DATABASE_URL as a fallback.
import { PrismaClient } from "@prisma/client";
import { randomUUID } from "node:crypto";
import { env } from "../src/config/env.js";
import { hashPassword, temporaryPassword } from "../src/utils/passwordUtils.js";
function databaseIdentity(value) {
  const u = new URL(value);
  return `${u.hostname.replace("-pooler", "")}${u.pathname}`;
}
let db;
try {
  const target = process.env.PERFORMANCE_DATABASE_URL;
  if (!process.argv.includes("--confirm-performance-seed") || !target)
    throw new Error(
      "Require --confirm-performance-seed and PERFORMANCE_DATABASE_URL",
    );
  if (
    [env.DATABASE_URL, env.DIRECT_URL]
      .filter(Boolean)
      .some((value) => databaseIdentity(value) === databaseIdentity(target))
  )
    throw new Error(
      "Performance database must differ from development database",
    );
  const count = Number(process.env.PERFORMANCE_STUDENTS || 100000);
  if (!Number.isInteger(count) || count < 1 || count > 100000)
    throw new Error("PERFORMANCE_STUDENTS must be 1..100000");
  const passwordHash = await hashPassword(temporaryPassword());
  db = new PrismaClient({ datasources: { db: { url: target } } });
  // Only run after migrations on a dedicated empty database. Reruns create no duplicates.
  const existing = await db.user.findFirst({
    where: { NOT: { email: { endsWith: "@performance.example.invalid" } } },
    select: { id: true },
  });
  if (existing)
    throw new Error(
      "Performance target contains non-performance accounts; refusing",
    );
  for (let start = 0; start < count; start += 500) {
    const batch = Array.from(
      { length: Math.min(500, count - start) },
      (_, i) => ({
        id: randomUUID(),
        email: `perf${start + i}@performance.example.invalid`,
        name: `Performance Student ${start + i}`,
        passwordHash,
        role: "STUDENT",
        mustChangePassword: true,
      }),
    );
    await db.user.createMany({ data: batch, skipDuplicates: true });
    const users = await db.user.findMany({
      where: { email: { in: batch.map((v) => v.email) } },
      select: { id: true, email: true },
    });
    await db.studentProfile.createMany({
      data: users.map((u) => ({
        userId: u.id,
        enrollmentNumber: `PERF-${u.email.split("@")[0].slice(4)}`,
        department: "Performance Engineering",
        course: "Synthetic",
        semester: 1,
        academicYear: "2026-2027",
        admissionDate: new Date("2026-07-01"),
      })),
      skipDuplicates: true,
    });
  }
  console.log(
    JSON.stringify({
      status: "complete",
      targetStudents: count,
      performanceDatabase: true,
    }),
  );
} catch (e) {
  console.error(
    e instanceof Error && e.message.startsWith("Require")
      ? e.message
      : "Performance seed refused or failed; check safety flag, dedicated database and migrations. No credentials logged.",
  );
  process.exitCode = 1;
} finally {
  if (db) await db.$disconnect();
}
