import swaggerJsdoc from "swagger-jsdoc";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import {
  staffLoginSchema,
  studentLoginSchema,
  changePasswordSchema,
} from "../modules/auth/auth.validation.js";
import {
  createStudent,
  selfUpdate,
  staffUpdate,
  status as studentStatus,
} from "../modules/students/students.validation.js";
import {
  bookSchema,
  copySchema,
  bulkCopySchema,
} from "../modules/books/books.validation.js";
import {
  categoryCreateSchema,
  categoryUpdateSchema,
} from "../modules/categories/categories.validation.js";
import {
  issueSchema,
  returnSchema,
  notesSchema,
  querySchema as loanQuery,
} from "../modules/loans/loans.validation.js";
import {
  paymentSchema,
  waiveSchema,
  fineQuery,
} from "../modules/fines/fines.validation.js";
import { settingsSchema } from "../modules/settings/settings.validation.js";
import { notificationQuery } from "../modules/notifications/notifications.validation.js";
import { dashboardQuery } from "../modules/dashboard/dashboard.validation.js";
import { reportQuery } from "../modules/reports/reports.validation.js";
import { auditQuery } from "../modules/audit/audit.validation.js";
import { refineResponseContracts } from "./openapiResponses.js";

// Convert installed Zod 3 schemas to OpenAPI without another dependency.
export function schemaOf(s) {
  const d = s._def;
  let result = {};
  switch (d.typeName) {
    case "ZodEffects":
      return schemaOf(d.schema);
    case "ZodOptional":
      return schemaOf(d.innerType);
    case "ZodNullable":
      return { ...schemaOf(d.innerType), nullable: true };
    case "ZodDefault":
      return { ...schemaOf(d.innerType), default: d.defaultValue() };
    case "ZodString":
      result = { type: "string" };
      for (const c of d.checks || []) {
        if (c.kind === "min") result.minLength = c.value;
        if (c.kind === "max") result.maxLength = c.value;
        if (["email", "uuid", "url"].includes(c.kind))
          result.format = c.kind === "url" ? "uri" : c.kind;
        if (c.kind === "regex") result.pattern = c.regex.source;
      }
      return result;
    case "ZodNumber":
      result = {
        type: d.checks.some((c) => c.kind === "int") ? "integer" : "number",
      };
      for (const c of d.checks) {
        if (c.kind === "min") result.minimum = c.value;
        if (c.kind === "max") result.maximum = c.value;
      }
      return result;
    case "ZodBoolean":
      return { type: "boolean" };
    case "ZodDate":
      return {
        type: "string",
        format: "date-time",
        description:
          "ISO date or date-time accepted; date-only fields persist as PostgreSQL DATE.",
      };
    case "ZodEnum":
      return { type: "string", enum: d.values };
    case "ZodObject": {
      const shape = d.shape();
      return {
        type: "object",
        properties: Object.fromEntries(
          Object.entries(shape).map(([k, v]) => [k, schemaOf(v)]),
        ),
        required: Object.entries(shape)
          .filter(([, v]) => !v.isOptional())
          .map(([k]) => k),
        additionalProperties: false,
      };
    }
    default:
      return result;
  }
}
const ref = (name) => ({ $ref: `#/components/schemas/${name}` });
const obj = (properties) => ({ type: "object", properties });
const arr = (items) => ({ type: "array", items });
const str = { type: "string" },
  num = { type: "integer" },
  bool = { type: "boolean" };
const schemas = {};
const secretFields = new Set([
  "passwordHash",
  "refreshTokenHash",
  "previousTokenHash",
]);
for (const model of Prisma.dmmf.datamodel.models) {
  schemas[model.name] = obj(
    Object.fromEntries(
      model.fields
        .filter((f) => f.kind !== "object" && !secretFields.has(f.name))
        .map((f) => [
          f.name,
          {
            type: ["Int", "Float"].includes(f.type)
              ? "number"
              : f.type === "Boolean"
                ? "boolean"
                : f.type === "Json"
                  ? "object"
                  : "string",
            ...(!f.isRequired ? { nullable: true } : {}),
            ...(f.type === "DateTime" ? { format: "date-time" } : {}),
            ...(f.type === "Decimal"
              ? { description: "Decimal money serialized as a JSON string" }
              : {}),
          },
        ]),
    ),
  );
}
schemas.Pagination = obj({
  page: num,
  limit: num,
  total: num,
  totalPages: {
    ...num,
    description:
      "Present on CRUD and reporting lists; omitted by older circulation lists.",
  },
});
schemas.InventoryCounts = obj(
  Object.fromEntries(
    ["total", "available", "borrowed", "reserved", "damaged", "lost"].map(
      (k) => [k, num],
    ),
  ),
);
schemas.Student = obj({
  id: str,
  name: str,
  email: str,
  role: { type: "string", enum: ["STUDENT"] },
  status: str,
  mustChangePassword: bool,
  createdAt: str,
  studentProfile: ref("StudentProfile"),
});
schemas.BookDetail = {
  allOf: [
    ref("Book"),
    obj({ category: ref("Category"), inventory: ref("InventoryCounts") }),
  ],
};
schemas.LoanDetail = {
  allOf: [
    ref("Loan"),
    obj({
      student: obj({
        id: str,
        enrollmentNumber: str,
        user: obj({
          id: str,
          name: str,
          status: str,
          mustChangePassword: bool,
        }),
      }),
      bookCopy: {
        allOf: [
          ref("BookCopy"),
          obj({
            book: obj({ id: str, title: str, author: str, isArchived: bool }),
          }),
        ],
      },
      overdueDays: num,
      daysRemaining: num,
      estimatedFine: str,
      renewalEligible: bool,
    }),
  ],
};
schemas.FineDetail = { allOf: [ref("Fine"), obj({ outstanding: str })] };
const personalLoanSummary = obj({
  issuedAt: { type: "string", format: "date-time" },
  bookCopy: obj({ accessionNumber: str, book: obj({ title: str }) }),
});
schemas.PersonalLoanHistory = {
  allOf: [ref("LoanList"), obj({ fine: { ...obj({ amount: str, status: str }), nullable: true } })],
};
schemas.PersonalFine = {
  allOf: [ref("FineDetail"), obj({ loan: personalLoanSummary })],
};
schemas.PersonalPayment = {
  allOf: [ref("FinePayment"), obj({ fine: obj({ loanId: str, loan: personalLoanSummary }) })],
};
schemas.FineTotals = obj({
  amount: str,
  paidAmount: str,
  waivedAmount: str,
  outstanding: str,
});
schemas.Activity = obj({
  range: obj({ from: str, to: str }),
  daily: arr(obj({ date: str, issued: num, returned: num })),
  weekly: arr(obj({ period: str, issued: num, returned: num })),
  monthly: arr(obj({ period: str, issued: num, returned: num })),
});
schemas.AdminDashboard = obj({
  students: obj({ total: num, active: num, suspended: num }),
  books: obj({ totalUnique: num, totalCopies: num }),
  inventoryDistribution: { type: "object", additionalProperties: num },
  loans: obj({
    active: num,
    overdue: num,
    issuedToday: num,
    returnedToday: num,
  }),
  fines: {
    allOf: [
      ref("FineTotals"),
      obj({ totalCollected: str, estimatedActiveOverdue: str }),
    ],
  },
  recentTransactions: arr(ref("LoanDetail")),
  activity: ref("Activity"),
  popularBooks: arr(
    obj({ id: str, title: str, author: str, borrowCount: num }),
  ),
});
schemas.StudentDashboard = obj({
  profile: {
    allOf: [
      ref("StudentProfile"),
      obj({
        user: obj({
          id: str,
          name: str,
          email: str,
          status: str,
          mustChangePassword: bool,
        }),
      }),
    ],
  },
  borrowing: obj({
    active: num,
    maxBorrowLimit: num,
    remainingCapacity: num,
    dueToday: num,
    dueWithinSevenDays: num,
    overdue: num,
    totalReturned: num,
    eligible: bool,
    reasons: arr(str),
  }),
  fines: { allOf: [ref("FineTotals"), obj({ estimatedActiveOverdue: str })] },
  currentLoans: arr(ref("LoanDetail")),
  currentLoansTruncated: bool,
  recentHistory: arr(ref("LoanDetail")),
  notifications: obj({ unreadCount: num, recent: arr(ref("Notification")) }),
});
schemas.AuditEntry = obj({
  id: str,
  actorId: { ...str, nullable: true },
  action: str,
  entityType: str,
  entityId: str,
  createdAt: str,
  actor: { ...obj({ id: str, name: str, role: str }), nullable: true },
});
schemas.Error = obj({
  success: { type: "boolean", enum: [false] },
  message: str,
  code: str,
});
const page = (shape) =>
  obj({ items: arr(shape), pagination: ref("Pagination") });
const pageQuery = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().optional(),
});
const fields = (base, extras) => base.extend(extras);
const optional = z.string().optional();
export const operations = [];
function add(
  method,
  path,
  roles,
  data,
  body,
  query,
  description = "",
  code = 200,
) {
  operations.push({
    method,
    path,
    roles,
    data,
    body: body ? schemaOf(body) : undefined,
    query: query ? schemaOf(query) : undefined,
    description,
    code,
  });
}
add("get", "/", "PUBLIC", obj({ service: str }));
add(
  "get",
  "/health",
  "PUBLIC",
  obj({ status: str, uptime: { type: "number" } }),
);
add(
  "get",
  "/ready",
  "PUBLIC",
  obj({ status: str }),
  undefined,
  undefined,
  "503 when the database is unavailable",
);
add("get", "/api/v1", "PUBLIC", obj({ version: str }));
const api = (method, path, ...args) => add(method, "/api/v1" + path, ...args);
api(
  "get",
  "/pagination-check",
  "PUBLIC",
  obj({ page: num, limit: num, skip: num }),
  undefined,
  pageQuery,
  "Pagination diagnostic endpoint.",
);
api("get", "/auth/csrf", "PUBLIC", obj({ csrfToken: str }));
api(
  "post",
  "/auth/admin/login",
  "PUBLIC",
  obj({ user: ref("User") }),
  staffLoginSchema,
  undefined,
  "ADMIN and LIBRARIAN portal. Sanitized user fields: id,name,email,role,status,mustChangePassword.",
);
api(
  "post",
  "/auth/student/login",
  "PUBLIC",
  obj({ user: ref("User"), studentProfile: ref("StudentProfile") }),
  studentLoginSchema,
);
api(
  "post",
  "/auth/refresh",
  "REFRESH_COOKIE",
  obj({ user: obj({ id: str, role: str, status: str }) }),
  undefined,
  undefined,
  "Rotate opaque refresh cookie. Never return tokens in JSON.",
);
for (const p of ["logout", "logout-all"])
  api("post", `/auth/${p}`, "AUTHENTICATED", obj({}));
api(
  "get",
  "/auth/me",
  "AUTHENTICATED",
  obj({
    user: obj({
      id: str,
      name: str,
      email: str,
      role: str,
      status: str,
      mustChangePassword: bool,
      sessionId: str,
    }),
  }),
);
api(
  "patch",
  "/auth/change-password",
  "AUTHENTICATED",
  obj({}),
  changePasswordSchema,
  undefined,
  "Clears cookies and revokes all sessions; log in again.",
);
api(
  "get",
  "/auth/sessions",
  "AUTHENTICATED",
  obj({
    sessions: arr(
      obj({
        id: str,
        userAgent: str,
        createdAt: str,
        expiresAt: str,
        current: bool,
      }),
    ),
  }),
);
api("delete", "/auth/sessions/{id}", "AUTHENTICATED", obj({}));
api(
  "post",
  "/students",
  "STAFF",
  obj({
    user: ref("Student"),
    temporaryPassword: {
      ...str,
      description:
        "Only present when generated; display once to authorized staff.",
    },
  }),
  createStudent,
  undefined,
  "Creates User and StudentProfile atomically; role is server-assigned.",
  201,
);
api(
  "get",
  "/students",
  "STAFF",
  page(ref("Student")),
  undefined,
  fields(pageQuery, {
    department: optional,
    course: optional,
    semester: z.coerce.number().int().min(1).max(20).optional(),
    status: z.enum(["ACTIVE", "SUSPENDED", "INACTIVE"]).optional(),
    sortBy: z.enum(["name", "email", "createdAt"]).optional(),
    sortOrder: z.enum(["asc", "desc"]).optional(),
  }),
);
api("get", "/students/{id}", "STAFF", ref("Student"));
api("patch", "/students/{id}", "STAFF", ref("Student"), staffUpdate);
api("patch", "/students/{id}/status", "STAFF", ref("Student"), studentStatus);
api(
  "post",
  "/students/{id}/reset-password",
  "STAFF",
  obj({ temporaryPassword: str }),
);
api("get", "/me/profile", "STUDENT", ref("Student"));
api("patch", "/me/profile", "STUDENT", ref("Student"), selfUpdate);
api(
  "get",
  "/categories",
  "AUTHENTICATED",
  page({ allOf: [ref("Category"), obj({ bookCount: num })] }),
  undefined,
  pageQuery,
);
api("get", "/categories/{id}", "AUTHENTICATED", {
  allOf: [ref("Category"), obj({ bookCount: num })],
});
api(
  "post",
  "/categories",
  "STAFF",
  ref("Category"),
  categoryCreateSchema,
  undefined,
  "Unique name",
  201,
);
api(
  "patch",
  "/categories/{id}",
  "STAFF",
  ref("Category"),
  categoryUpdateSchema,
);
api(
  "delete",
  "/categories/{id}",
  "STAFF",
  obj({}),
  undefined,
  undefined,
  "409 if associated books exist.",
);
api(
  "get",
  "/books",
  "AUTHENTICATED",
  page(ref("BookDetail")),
  undefined,
  fields(pageQuery, {
    categoryId: z.string().uuid().optional(),
    author: optional,
    language: optional,
    availability: z.enum(["true", "false"]).optional(),
    isArchived: z.enum(["true", "false"]).optional(),
    sortBy: z
      .enum(["title", "author", "createdAt", "publicationYear"])
      .optional(),
    sortOrder: z.enum(["asc", "desc"]).optional(),
  }),
  "Students always see only non-archived books.",
);
api("get", "/books/{id}", "AUTHENTICATED", ref("BookDetail"));
api("post", "/books", "STAFF", ref("Book"), bookSchema, undefined, "", 201);
api("patch", "/books/{id}", "STAFF", ref("Book"), bookSchema.partial());
for (const p of ["archive", "restore"])
  api("patch", `/books/{id}/${p}`, "STAFF", ref("Book"));
api(
  "get",
  "/books/{id}/copies",
  "STAFF",
  page(ref("BookCopy")),
  undefined,
  pageQuery,
);
api(
  "post",
  "/books/{id}/copies",
  "STAFF",
  ref("BookCopy"),
  copySchema,
  undefined,
  "",
  201,
);
api(
  "post",
  "/books/{id}/copies/bulk",
  "STAFF",
  obj({ copies: arr(ref("BookCopy")) }),
  bulkCopySchema,
  undefined,
  "Maximum 100; generated accession numbers use random request identifiers.",
  201,
);
api(
  "get",
  "/inventory/copies",
  "STAFF",
  page({
    allOf: [
      ref("BookCopy"),
      obj({ book: obj({ id: str, title: str, author: str }) }),
    ],
  }),
  undefined,
  fields(pageQuery, { status: optional, bookId: z.string().uuid().optional() }),
  "Inventory filters by status/bookId; search matches accession number, barcode or book title (case insensitive).",
);
api("get", "/inventory/copies/{id}", "STAFF", {
  allOf: [ref("BookCopy"), obj({ book: ref("Book") })],
});
api(
  "patch",
  "/inventory/copies/{id}",
  "STAFF",
  ref("BookCopy"),
  copySchema.pick({ condition: true, barcode: true }),
);
api(
  "patch",
  "/inventory/copies/{id}/status",
  "STAFF",
  ref("BookCopy"),
  z.object({
    status: z.enum(["AVAILABLE", "MAINTENANCE", "DAMAGED", "WITHDRAWN"]),
  }),
);
api(
  "get",
  "/inventory/summary",
  "STAFF",
  obj({ total: num, byStatus: { type: "object", additionalProperties: num } }),
);
api(
  "post",
  "/loans/issue",
  "ISSUE_BOOK",
  ref("LoanDetail"),
  issueSchema,
  undefined,
  "Use StudentProfile UUID or enrollmentNumber; use bookCopyId or accessionNumber. Mandatory password change must be complete.",
  201,
);
for (const p of ["/loans", "/loans/overdue"])
  api("get", p, "ISSUE_BOOK", page(ref("LoanDetail")), undefined, loanQuery);
api("get", "/loans/{id}", "ISSUE_BOOK", ref("LoanDetail"));
api(
  "post",
  "/loans/{id}/return",
  "RETURN_BOOK",
  ref("LoanDetail"),
  returnSchema,
);
api("post", "/loans/{id}/renew", "ISSUE_BOOK", ref("LoanDetail"), notesSchema);
api(
  "post",
  "/loans/{id}/mark-lost",
  "ISSUE_BOOK",
  ref("LoanDetail"),
  notesSchema,
);
api(
  "get",
  "/fines",
  "MANAGE_FINES",
  page(ref("FineDetail")),
  undefined,
  fineQuery,
);
api("get", "/fines/{id}", "MANAGE_FINES", ref("FineDetail"));
api(
  "get",
  "/fines/{id}/payments",
  "MANAGE_FINES",
  page(ref("FinePayment")),
  undefined,
  fineQuery,
);
api(
  "post",
  "/fines/{id}/payments",
  "MANAGE_FINES",
  ref("FinePayment"),
  paymentSchema,
  undefined,
  "Amounts are decimal strings; duplicate identical idempotency keys replay original receipt.",
);
api("post", "/fines/{id}/waive", "WAIVE_FINE", ref("Fine"), waiveSchema);
for (const p of ["loans", "history", "fines", "payments"])
  api(
    "get",
    `/me/${p}`,
    "STUDENT",
    page(
      ref(
        p === "payments"
          ? "PersonalPayment"
          : p === "fines"
            ? "PersonalFine"
            : p === "history" ? "PersonalLoanHistory" : "LoanDetail",
      ),
    ),
    undefined,
    ["loans", "history"].includes(p) ? loanQuery : fineQuery,
    "Identity comes only from the authenticated session.",
  );
for (const p of ["loans", "fines"])
  api(
    "get",
    `/students/{id}/${p}`,
    "STAFF",
    page(ref(p === "loans" ? "LoanDetail" : "FineDetail")),
    undefined,
    p === "loans" ? loanQuery : fineQuery,
    "ID is User UUID, not StudentProfile UUID.",
  );
api(
  "get",
  "/dashboard/admin",
  "VIEW_REPORTS",
  ref("AdminDashboard"),
  undefined,
  dashboardQuery,
);
api(
  "get",
  "/dashboard/admin/activity",
  "VIEW_REPORTS",
  ref("Activity"),
  undefined,
  dashboardQuery,
);
api(
  "get",
  "/dashboard/admin/popular-books",
  "VIEW_REPORTS",
  obj({
    range: obj({ from: str, to: str }),
    items: arr(obj({ id: str, title: str, author: str, borrowCount: num })),
  }),
  undefined,
  dashboardQuery,
);
api("get", "/me/dashboard", "STUDENT", ref("StudentDashboard"));
api("get", "/settings", "VIEW_REPORTS", ref("LibrarySettings"));
api(
  "patch",
  "/settings",
  "MANAGE_SETTINGS",
  ref("LibrarySettings"),
  settingsSchema,
  undefined,
  "ADMIN only. Existing loan due dates and fine-rate snapshots remain unchanged.",
);
api(
  "get",
  "/me/notifications",
  "AUTHENTICATED",
  page(ref("Notification")),
  undefined,
  notificationQuery,
);
api(
  "get",
  "/me/notifications/unread-count",
  "AUTHENTICATED",
  obj({ count: num }),
);
api(
  "patch",
  "/me/notifications/{id}/read",
  "AUTHENTICATED",
  obj({ updated: num }),
);
api(
  "patch",
  "/me/notifications/read-all",
  "AUTHENTICATED",
  obj({ updated: num }),
);
for (const p of ["loans", "overdue", "fines", "inventory", "students"])
  api(
    "get",
    `/reports/${p}`,
    "VIEW_REPORTS",
    obj({
      range: obj({ from: str, to: str }),
      summary: { type: "object" },
      items: arr(
        ref(
          p === "students"
            ? "StudentProfile"
            : p === "inventory"
              ? "BookCopy"
              : p === "fines"
                ? "FineDetail"
                : "LoanDetail",
        ),
      ),
      pagination: ref("Pagination"),
    }),
    undefined,
    reportQuery,
    "Date range applies to issuedAt for loans, createdAt for other reports; default trailing 31 Kolkata days, max 366. CSV exports only the requested page (max 100), nesting as quoted JSON; formula cells escaped.",
  );
api(
  "get",
  "/audit-logs",
  "VIEW_AUDIT_LOGS",
  obj({
    ...page(ref("AuditEntry")).properties,
    range: obj({ from: str, to: str }),
  }),
  undefined,
  auditQuery,
);
api(
  "get",
  "/audit-logs/{id}",
  "VIEW_AUDIT_LOGS",
  ref("AuditEntry"),
  undefined,
  undefined,
  "ADMIN only; arbitrary metadata is excluded for credential safety.",
);
refineResponseContracts(schemas, operations);
const paths = {};
for (const op of operations) {
  const mutation = ["post", "patch", "put", "delete"].includes(op.method);
  const parameters = [
    ...Array.from(op.path.matchAll(/\{(\w+)\}/g), (m) => ({
      name: m[1],
      in: "path",
      required: true,
      schema: { type: "string", format: "uuid" },
    })),
    ...Object.entries(op.query?.properties || {}).map(([name, schema]) => ({
      name,
      in: "query",
      required: op.query.required?.includes(name) || false,
      schema,
    })),
    ...(mutation
      ? [
          {
            name: "X-CSRF-Token",
            in: "header",
            required: true,
            schema: str,
            description:
              "Value from GET /api/v1/auth/csrf; matching library_csrf cookie required.",
          },
        ]
      : []),
  ];
  const response = obj({
    success: { type: "boolean", enum: [true] },
    message: str,
    data: op.data,
  });
  paths[op.path] ??= {};
  paths[op.path][op.method] = {
    tags: [op.path.split("/")[3] || "System"],
    summary: `${op.method.toUpperCase()} ${op.path}`,
    description: `Access: ${op.roles}. ${op.description}`,
    security:
      op.roles === "PUBLIC"
        ? []
        : op.roles === "REFRESH_COOKIE"
          ? [{ refreshCookie: [] }]
          : [{ accessCookie: [] }],
    parameters,
    ...(op.body
      ? {
          requestBody: {
            required: true,
            content: { "application/json": { schema: op.body } },
          },
        }
      : {}),
    responses: {
      [op.code]: {
        description: "Success",
        content: { "application/json": { schema: response } },
      },
      ...Object.fromEntries(
        [400, 401, 403, 404, 409, 429, 500, 503].map((code) => [
          code,
          {
            description: "Error; see response code",
            content: { "application/json": { schema: ref("Error") } },
          },
        ]),
      ),
    },
  };
}
for (const [path, methods] of Object.entries(paths)) {
  if (path.startsWith('/api/v1/reports/')) {
    methods.get.responses[200].content['text/csv'] = {
      schema: {type:'string', description:'Bounded CSV page when format=csv; no JSON envelope.'}
    };
  }
}
export const openapi = swaggerJsdoc({
  definition: {
    openapi: "3.0.3",
    info: {
      title: "Library Management System API",
      version: "1.0.0",
      description:
        "Cookie authentication; get CSRF first, then include credentials and X-CSRF-Token on mutations. Reservation API is disabled. Renewals are staff-only. Money fields are decimal strings.",
    },
    servers: [{ url: "/" }],
    paths,
    components: {
      schemas,
      securitySchemes: {
        accessCookie: { type: "apiKey", in: "cookie", name: "library_access" },
        refreshCookie: {
          type: "apiKey",
          in: "cookie",
          name: "library_refresh",
        },
      },
    },
  },
  apis: [],
});
