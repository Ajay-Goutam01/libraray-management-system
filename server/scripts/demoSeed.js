import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { prisma } from "../src/config/database.js";
import { env } from "../src/config/env.js";
import {
  hashPassword,
  temporaryPassword,
  passwordIsValid,
} from "../src/utils/passwordUtils.js";
import { calendarDate, addDays, policies } from "../src/utils/circulation.js";

export function seedId(key) {
  const h = createHash("sha256").update(`library-demo-v1:${key}`).digest("hex");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-a${h.slice(17, 20)}-${h.slice(20, 32)}`;
}
const directory = fileURLToPath(new URL("../.local/", import.meta.url));
const credentialsPath = fileURLToPath(
  new URL("../.local/demo-credentials.json", import.meta.url),
);
const categories = [
  "Data Structures",
  "Algorithms",
  "Operating Systems",
  "Computer Networks",
  "Database Management Systems",
  "Programming Languages",
  "Software Engineering",
  "Artificial Intelligence",
  "Cloud Computing",
  "Mathematics",
];
const subjects = [
  [
    "Arrays and Lists",
    "Trees and Graphs",
    "Hash Tables",
    "Advanced Trees",
    "Data Organization",
    "Memory Structures",
    "Collections",
    "Graph Representation",
    "Practical Data Structures",
    "Persistent Structures",
  ],
  [
    "Algorithm Design",
    "Dynamic Programming",
    "Greedy Methods",
    "Graph Algorithms",
    "Sorting and Searching",
    "Computational Complexity",
    "Randomized Algorithms",
    "Optimization",
    "String Algorithms",
    "Algorithm Engineering",
  ],
  [
    "Operating System Principles",
    "Process Scheduling",
    "Virtual Memory",
    "Concurrency",
    "File Systems",
    "Linux Internals",
    "Distributed Operating Systems",
    "Systems Programming",
    "Kernel Design",
    "Storage Systems",
  ],
  [
    "Networking Fundamentals",
    "TCP/IP",
    "Routing",
    "Wireless Networks",
    "Network Security",
    "Network Programming",
    "Software Defined Networks",
    "Internet Architecture",
    "Network Performance",
    "Network Administration",
  ],
  [
    "Relational Databases",
    "Database Design",
    "SQL Programming",
    "Transactions",
    "Query Optimization",
    "Data Warehousing",
    "Database Internals",
    "Distributed Databases",
    "Data Modeling",
    "Database Administration",
  ],
  [
    "Programming in C",
    "Modern Java",
    "Python Programming",
    "JavaScript Essentials",
    "Functional Programming",
    "Compiler Construction",
    "Language Design",
    "Programming Paradigms",
    "Object Oriented Programming",
    "Type Systems",
  ],
  [
    "Software Requirements",
    "Software Architecture",
    "Testing Methods",
    "Agile Development",
    "Design Patterns",
    "Software Quality",
    "Project Management",
    "Software Maintenance",
    "DevOps Engineering",
    "Secure Software Design",
  ],
  [
    "Introduction to AI",
    "Machine Learning",
    "Neural Networks",
    "Natural Language Processing",
    "Computer Vision",
    "Knowledge Representation",
    "Reinforcement Learning",
    "AI Ethics",
    "Deep Learning",
    "Intelligent Systems",
  ],
  [
    "Cloud Foundations",
    "Cloud Architecture",
    "Distributed Systems",
    "Cloud Security",
    "Container Platforms",
    "Cloud Storage",
    "Cloud Networking",
    "Serverless Computing",
    "Cloud Operations",
    "Scalable Services",
  ],
  [
    "Discrete Mathematics",
    "Linear Algebra",
    "Probability",
    "Statistics",
    "Calculus",
    "Numerical Methods",
    "Graph Theory",
    "Optimization Methods",
    "Combinatorics",
    "Applied Mathematics",
  ],
];

async function credentials() {
  await mkdir(directory, { recursive: true, mode: 0o700 });
  if (process.platform === "win32") {
    const identity = execFileSync("whoami", [], { encoding: "utf8" }).trim();
    execFileSync(
      "icacls",
      [directory, "/inheritance:r", "/grant:r", `${identity}:(OI)(CI)F`],
      { stdio: "ignore" },
    );
  }
  let previous = {};
  try {
    previous = JSON.parse(await readFile(credentialsPath, "utf8"));
  } catch (e) {
    if (e.code !== "ENOENT") throw e;
  }
  const student =
    process.env.DEMO_STUDENT_PASSWORD ||
    previous.studentPassword ||
    temporaryPassword();
  const librarian =
    process.env.DEMO_LIBRARIAN_PASSWORD ||
    previous.librarianPassword ||
    temporaryPassword();
  if (!passwordIsValid(student) || !passwordIsValid(librarian))
    throw new Error("Invalid demo password configuration");
  // Private local file, ignored by git. Never print its contents. Reruns do not reset account passwords.
  await writeFile(
    credentialsPath,
    JSON.stringify(
      {
        studentPassword: student,
        librarianPassword: librarian,
        studentEmail: "demo.student01@example.invalid",
        librarianEmail: "demo.librarian01@example.invalid",
        notice:
          "Generated credentials apply only to accounts initially created by this seed. Reruns never reset accounts.",
      },
      null,
      2,
    ),
    { mode: 0o600 },
  );
  return { student, librarian };
}
async function main() {
  const actor = await prisma.user.findFirst({
    where: {
      role: "ADMIN",
      ...(env.ADMIN_EMAIL
        ? { email: env.ADMIN_EMAIL.trim().toLowerCase() }
        : {}),
    },
    select: { id: true },
  });
  if (!actor) throw new Error("Create an administrator before seeding");
  const s = await policies(prisma);
  const secrets = await credentials();
  const [studentHash, librarianHash] = await Promise.all([
    hashPassword(secrets.student),
    hashPassword(secrets.librarian),
  ]);
  const now = calendarDate();
  const names = [
    "Aarav Sharma",
    "Diya Patel",
    "Arjun Singh",
    "Ananya Rao",
    "Vihaan Kumar",
    "Ishita Mehta",
    "Aditya Nair",
    "Meera Joshi",
    "Rohan Das",
    "Kavya Iyer",
  ];
  await prisma.user.createMany({
    data: Array.from({ length: 52 }, (_, i) => ({
      id: seedId(`user-${i}`),
      name:
        i < 50
          ? `${names[i % 10]} ${Math.floor(i / 10) + 1}`
          : `Demo Librarian ${i - 49}`,
      email:
        i < 50
          ? `demo.student${String(i + 1).padStart(2, "0")}@example.invalid`
          : `demo.librarian${String(i - 49).padStart(2, "0")}@example.invalid`,
      passwordHash: i < 50 ? studentHash : librarianHash,
      role: i < 50 ? "STUDENT" : "LIBRARIAN",
      status: "ACTIVE",
      mustChangePassword: i >= 50,
    })),
    skipDuplicates: true,
  });
  await prisma.studentProfile.createMany({
    data: Array.from({ length: 50 }, (_, i) => ({
      id: seedId(`student-${i}`),
      userId: seedId(`user-${i}`),
      enrollmentNumber: `DEMO-V1-${String(i + 1).padStart(4, "0")}`,
      department: [
        "Computer Science",
        "Information Technology",
        "Electronics",
        "Mechanical Engineering",
        "Electrical Engineering",
      ][i % 5],
      course: "B.Tech",
      semester: (i % 8) + 1,
      academicYear: "2026-2027",
      admissionDate: new Date("2024-07-01"),
    })),
    skipDuplicates: true,
  });
  await prisma.category.createMany({
    data: categories.map((name, i) => ({
      id: seedId(`category-${i}`),
      name: `Demo: ${name}`,
      description: "Synthetic demonstration category",
    })),
    skipDuplicates: true,
  });
  await prisma.book.createMany({
    data: Array.from({ length: 100 }, (_, i) => ({
      id: seedId(`book-${i}`),
      title: subjects[Math.floor(i / 10)][i % 10],
      author: names[i % 10],
      publisher: "Demo Academic Press (synthetic)",
      publicationYear: 2020 + (i % 7),
      edition: String(1 + (i % 3)),
      language: "English",
      description: `Synthetic teaching reference in ${categories[Math.floor(i / 10)]}.`,
      categoryId: seedId(`category-${Math.floor(i / 10)}`),
      shelfLocation: `D${Math.floor(i / 10) + 1}-${(i % 10) + 1}`,
    })),
    skipDuplicates: true,
  });
  await prisma.bookCopy.createMany({
    data: Array.from({ length: 300 }, (_, i) => ({
      id: seedId(`copy-${i}`),
      bookId: seedId(`book-${Math.floor(i / 3)}`),
      accessionNumber: `DEMO-V1-COPY-${String(i + 1).padStart(4, "0")}`,
      condition: i >= 295 ? "DAMAGED" : "GOOD",
      status: i >= 295 ? "DAMAGED" : "AVAILABLE",
      acquiredAt: addDays(now, -90),
    })),
    skipDuplicates: true,
  });
  for (let i = 0; i < 55; i++) {
    await prisma.$transaction(
      async (tx) => {
        const id = seedId(`loan-${i}`);
        if (await tx.loan.findUnique({ where: { id }, select: { id: true } }))
          return;
        const returned = i >= 30 && i < 50,
          lost = i >= 50,
          overdue = i >= 20 && i < 30;
        const studentId = seedId(`student-${i % 50}`),
          bookCopyId = seedId(`copy-${i}`);
        const copy = await tx.bookCopy.findUnique({
          where: { id: bookCopyId },
          select: { status: true },
        });
        if (copy.status !== "AVAILABLE") return;
        const issuedAt = addDays(now, -(returned || overdue || lost ? 30 : 3));
        const dueDate = addDays(
          now,
          returned ? -10 : overdue ? -5 : lost ? -1 : 11,
        );
        const returnedAt = returned ? addDays(now, -7) : null;
        await tx.loan.create({
          data: {
            id,
            studentId,
            bookCopyId,
            issuedById: actor.id,
            returnedToId: returned ? actor.id : null,
            issuedAt,
            dueDate,
            returnedAt,
            status: returned ? "RETURNED" : lost ? "LOST" : "ACTIVE",
            fineRatePerDay: s.finePerDay,
            notes: "Synthetic demo-v1 history",
          },
        });
        await tx.bookCopy.update({
          where: { id: bookCopyId },
          data: { status: returned ? "AVAILABLE" : lost ? "LOST" : "BORROWED" },
        });
        if (returned) {
          const amount = s.finePerDay.mul(3);
          if (amount.gt(0)) {
            const paid =
              i % 3 === 0
                ? amount
                : i % 3 === 1
                  ? amount.div(2).toDecimalPlaces(2)
                  : amount.mul(0);
            await tx.fine.create({
              data: {
                id: seedId(`fine-${i}`),
                loanId: id,
                studentId,
                amount,
                paidAmount: paid,
                status: paid.equals(amount)
                  ? "PAID"
                  : paid.gt(0)
                    ? "PARTIALLY_PAID"
                    : "UNPAID",
                paidAt: paid.equals(amount) ? returnedAt : null,
              },
            });
            if (paid.gt(0))
              await tx.finePayment.create({
                data: {
                  id: seedId(`payment-${i}`),
                  fineId: seedId(`fine-${i}`),
                  amount: paid,
                  receivedById: actor.id,
                  paymentMethod: "CASH",
                  idempotencyKey: `demo-v1-payment-${i}`,
                  paidAt: returnedAt,
                  notes: "Synthetic settlement",
                },
              });
          }
        }
        await tx.notification.create({
          data: {
            id: seedId(`notice-${i}`),
            userId: seedId(`user-${i % 50}`),
            title: returned
              ? "Book returned"
              : overdue
                ? "Overdue book"
                : "Library update",
            message:
              "Synthetic demo record. Check your dashboard for due dates and fines.",
            type: returned
              ? "BOOK_RETURNED"
              : overdue
                ? "OVERDUE"
                : "BOOK_ISSUED",
          },
        });
        await tx.auditLog.create({
          data: {
            id: seedId(`audit-${i}`),
            actorId: actor.id,
            action: "DEMO_SEED",
            entityType: "Loan",
            entityId: id,
            metadata: { synthetic: true },
          },
        });
      },
      { timeout: 60000, maxWait: 10000 },
    );
  }
  console.log(
    JSON.stringify({
      status: "complete",
      seed: "demo-v1",
      students: 50,
      librarians: 2,
      categories: 10,
      books: 100,
      copies: 300,
      credentialsFile: "server/.local/demo-credentials.json",
      activeStudent: "demo.student01@example.invalid",
      overdueStudent: "demo.student21@example.invalid",
      partialFineStudent: "demo.student32@example.invalid",
    }),
  );
}
try {
  await main();
} catch (e) {
  const kind = /reach database|connect|timed out/i.test(e.message)
    ? "database connection unavailable"
    : /engine|\.dll/i.test(e.message)
      ? "Prisma engine unavailable"
      : /password|authentication/i.test(e.message)
        ? "configuration authentication failed"
        : "inspect configuration or database constraints";
  console.error(
    `Demo seed failed (${e.code || e.errorCode || e.name}: ${kind}); existing data was preserved.`,
  );
  process.exitCode = 1;
} finally {
  await prisma.$disconnect();
}
