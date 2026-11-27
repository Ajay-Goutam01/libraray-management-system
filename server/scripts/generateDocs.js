import { mkdir, writeFile } from "node:fs/promises";
import { openapi, operations } from "../src/config/openapi.js";
const directory = new URL("../docs/", import.meta.url);
await mkdir(directory, { recursive: true });
const json = (value) => JSON.stringify(value, null, 2);
const block = (value) => "```json\n" + json(value) + "\n```";
const introduction = `# Frontend API contract

Generated from the implemented route registry and request validators. Regenerate with \`npm run docs:generate\`. OpenAPI is served at \`/api-docs.json\`; Swagger UI at \`/api-docs\`. No reservation or student-renewal API exists.

## Transport and authentication

Use relative \`/api/v1\` paths behind a same-origin frontend proxy. For local direct API requests use \`credentials: 'include'\` and set CLIENT_URL to the exact frontend origin. Obtain \`GET /api/v1/auth/csrf\` first, retain \`data.csrfToken\`, and send it as \`X-CSRF-Token\` on every POST/PATCH/DELETE. The matching \`library_csrf\` cookie is also required. Re-fetch CSRF after login. Send JSON content type for bodies. CSRF failure is HTTP 403, including login without CSRF.

Staff login body: \`{ "email": "staff@example.com", "password": "<entered password>" }\`. Student login uses \`identifier\` (email or enrollment number) and \`password\`. Staff and student portals reject the other role. Never store tokens in localStorage. Successful login and refresh set HttpOnly \`library_access\` (path /) and \`library_refresh\` (path /api/v1/auth). Cookies use SameSite=Lax, Secure in production, no Domain; CSRF cookie is readable. Cookie lifetimes are fixed at access 15 minutes and refresh 7 days; database sessions also expire after 7 days. ACCESS_TOKEN_EXPIRY changes JWT expiry only. REFRESH_TOKEN_EXPIRY currently does not alter the opaque session or cookie lifetime; keep defaults until coordinated lifetime configuration is implemented.

On a 401, call POST /api/v1/auth/refresh with CSRF and credentials once, serialized across requests; retry the original request once. A rotated refresh token replaces the previous cookie. Reusing the immediately previous token revokes its family; older rotated tokens are invalid but their historical hashes are not retained for family lookup. Do not refresh recursively on login failure. Logout revokes the current session and clears auth cookies. Password change revokes every session: log in again. A user with mustChangePassword=true must use the change-password screen before library APIs; auth/me and auth/change-password remain available.

ADMIN has all permissions. LIBRARIAN can manage students, books, inventory, circulation and payments and read reports/settings/dashboard; only ADMIN can waive fines, update settings and read audit logs. STUDENT can read the catalog and use /me APIs; identity always comes from the authenticated session. STAFF below means ADMIN or LIBRARIAN. ISSUE_BOOK, RETURN_BOOK, MANAGE_FINES and VIEW_REPORTS mean staff. WAIVE_FINE, MANAGE_SETTINGS and VIEW_AUDIT_LOGS mean ADMIN.

## Common formats

Success: \`{ "success": true, "message": "Operation successful", "data": {} }\`. Error: \`{ "success": false, "message": "Error message", "code": "ERROR_CODE" }\`; validation errors may additionally include \`details\` outside production. Use code for behavior and message for display; do not depend on message text. Every response includes X-Request-Id. Common statuses: 400 VALIDATION_ERROR; 401 UNAUTHENTICATED/INVALID_CREDENTIALS/INVALID_TOKEN/TOKEN_EXPIRED/SESSION_REVOKED; 403 FORBIDDEN/CSRF_INVALID/PASSWORD_CHANGE_REQUIRED; 404 NOT_FOUND or entity-specific code; 409 CONFLICT/BORROW_LIMIT/FINE_RESTRICTION/OVERDUE_RESTRICTION/COPY_UNAVAILABLE/RESERVATION_CONFLICT/RENEWAL_INELIGIBLE/INVALID_PAYMENT; 429 RATE_LIMITED or RATE_LIMIT_EXCEEDED (auth); 503 SERVICE_UNAVAILABLE/POLICY_UNAVAILABLE. Error codes in the source are authoritative.

IDs are UUID strings. Student CRUD and /students/{id}/loans use User.id; issue.studentId uses StudentProfile.id (or use enrollmentNumber). Prisma DateTime values serialize ISO 8601 UTC; dueDate/admissionDate are date-only database values serialized as midnight UTC. Display them as YYYY-MM-DD dates, not browser-local instants. Fine days and dashboard/report dates use Asia/Kolkata; the due date is inclusive. Decimal money is a JSON string; computed totals use two decimal places, Prisma scalar values may omit trailing zeros. Send money as decimal strings. Keep estimated active overdue fines separate from finalized balances.

List responses use items and pagination {page,limit,total,totalPages}; circulation lists omit totalPages, derive Math.ceil(total/limit). Defaults page=1,limit=20,maximum limit=100; dashboard recent/popular limit defaults10,max50. Report dates from/to are inclusive YYYY-MM-DD, default trailing31 days, maximum366 days. Dates filter issuedAt for loans and createdAt for other reports; dashboard headline totals are all-time, date filters apply to trends/popular books. Activity omits days with no events; frontend may fill zeros. Weekly period is Monday date, monthly period YYYY-MM. Notifications newest first; unread/read use isRead=false/true. Audit metadata is intentionally excluded. Renewals emit GENERAL notifications; overdue/due-soon alerts are computed dynamically without duplicate background messages.

Reports accept a common query schema, but only relevant filters apply: department/semester to loans, overdue, fines, students; categoryId to loans, overdue, fines, inventory; loanStatus to loans (overdue always ACTIVE); fineStatus to fines; inventoryStatus to inventory; studentStatus to students. format=csv exports only the selected page, maximum100 rows. Nested fields are quoted JSON, formula text is escaped. CSV has no JSON envelope. Report summary covers the whole filtered result, not just the page. Student department summary is capped at100 groups.

Loan mutation responses include base Loan plus student and bookCopy; estimatedFine/overdueDays are added on reads, daysRemaining/renewalEligible only on list reads. renewalEligible is a preliminary date/renewal-count hint; server mutation additionally checks account, fine and reservation policies. Student dashboard currentLoans has computed remaining/overdue days and fine estimate; recentHistory is a compact summary. Loan issue snapshots fine rate; settings changes do not change existing due dates/rates. Lost workflow records no replacement charge. Payments require a globally unique idempotencyKey; reuse only for retrying the same payment.

Cover images are optional; use frontend placeholders when absent. Inventory counts are derived from physical copies. Reservations remain disabled: existing queues block issuance/renewal conservatively. No online gateway, frontend, dashboard UI or deployment is included.

## Example requests

\`GET /api/v1/reports/loans?from=2026-11-01&to=2026-11-26&department=Computer%20Science&limit=20\`

\`POST /api/v1/loans/issue\` body: \`{ "enrollmentNumber": "DEMO-V1-0001", "accessionNumber": "DEMO-V1-COPY-0100" }\`

\`POST /api/v1/fines/{id}/payments\` body: \`{ "amount": "5.00", "paymentMethod": "CASH", "idempotencyKey": "a-unique-payment-key" }\`

\`PATCH /api/v1/settings\` body: \`{ "maxBorrowLimit": 5, "finePerDay": "5.00" }\`

## Endpoint contracts

Schemas below use OpenAPI JSON schema; $ref targets are defined in the final section. Optional/computed fields are described above and in endpoint descriptions. Sensitive credentials appear only in login input and one-time staff password delivery, never general response models.
`;
let markdown = introduction;
for (const op of operations) {
  markdown += `\n### ${op.method.toUpperCase()} ${op.path}\n\nAccess: **${op.roles}**. ${op.description}\n\n`;
  if (op.query) markdown += "Query parameters:\n\n" + block(op.query) + "\n\n";
  if (op.body) markdown += "JSON request body:\n\n" + block(op.body) + "\n\n";
  markdown +=
    `Success HTTP ${op.code}; data shape:\n\n` + block(op.data) + "\n";
}
markdown +=
  "\n## Shared response schemas\n\n" + block(openapi.components.schemas) + "\n";
await writeFile(
  new URL("FRONTEND_API_CONTRACT.md", directory),
  markdown,
  "utf8",
);
await writeFile(new URL("openapi.json", directory), json(openapi), "utf8");
const collection = {
  info: {
    name: "Library Management System",
    schema:
      "https://schema.getpostman.com/json/collection/v2.1.0/collection.json",
  },
  variable: [
    { key: "baseUrl", value: "http://localhost:5000" },
    { key: "csrfToken", value: "" },
  ],
  item: operations.map((op) => ({
    name: `${op.method.toUpperCase()} ${op.path}`,
    request: {
      method: op.method.toUpperCase(),
      header: ["post", "patch", "delete"].includes(op.method)
        ? [
            { key: "X-CSRF-Token", value: "{{csrfToken}}" },
            { key: "Content-Type", value: "application/json" },
          ]
        : [],
      url: "{{baseUrl}}" + op.path,
      description: `Access: ${op.roles}. ${op.description} See FRONTEND_API_CONTRACT.md for body/query schemas.`,
    },
    ...(op.path === "/api/v1/auth/csrf"
      ? {
          event: [
            {
              listen: "test",
              script: {
                exec: [
                  'pm.collectionVariables.set("csrfToken", pm.response.json().data.csrfToken);',
                ],
                type: "text/javascript",
              },
            },
          ],
        }
      : {}),
  })),
};
await writeFile(
  new URL("postman.collection.json", directory),
  json(collection),
  "utf8",
);
console.log(
  `Generated API contract, OpenAPI and Postman collection for ${operations.length} operations.`,
);
