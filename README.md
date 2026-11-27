# Library Management System

Libra is a JavaScript PERN library system designed for 100,000 registered students. Phases 1–6 provide the backend, Phases 7–8 provide the React staff portal, and Phase 9 adds the student portal.

## React staff portal — Phases 7–8

See [client/README.md](client/README.md) for frontend architecture, complete routes/permissions, authentication details, verification scripts and deployment preparation.

From `client`, run `npm ci` once and `npm run dev`. In a second terminal, run `npm run dev` from `server` with the existing environment configuration. Open **http://localhost:5173/admin/login**. Student login is at `/student/login`. Vite proxies `/api`, `/health` and `/ready` to port 5000; backend CLIENT_URL must match `http://localhost:5173`. Never expose backend secrets through VITE variables.

The client uses React/Vite, Tailwind, accessible Radix primitives, React Router, TanStack Query, Axios, React Hook Form/Zod, Recharts, Lucide and Sonner. Feature modules share validated forms, paginated tables, dialogs, query hooks and feedback components. Staff pages include dashboard, student management/history, catalog/category management, physical inventory, issue/return/renew/lost workflows, active/overdue/historical loans, manual payments and receipts, reports/CSV, audit, settings and notifications. ADMIN-only controls are hidden from librarians and guarded on both client and server. The student foundation provides login, mandatory password change, a separate protected layout and actual account profile.

HTTP-only cookies remain under browser control. Axios fetches the signed CSRF token before mutations, serializes refreshes, retries only appropriate authentication failures once, and clears query caches on authentication changes. No tokens or temporary passwords enter browser storage. Payment retries reuse their attempt's idempotency key. Dates use Asia/Kolkata; fine estimates and finalized balances are displayed separately.

Two compatible backend fixes were needed: inventory search now applies its documented search filter to accession/barcode/book title; fine lists accept an optional UUID `loanId` so returned-loan receipts retrieve their exact fine without depending on a history page. Both have regression tests. API operation count remains 77. No schema, applied migration, existing environment file or backend dependency was changed.

### Executed frontend-phase verification

- Frontend: **25 passed, 0 failed**; backend: **76 passed, 0 failed, 2 skipped** because no dedicated TEST_DATABASE_URL is configured. Both lint and production build commands passed. Backend build regenerated Prisma Client 6.19.3, validated the schema and regenerated API documentation.
- Live isolated-browser smoke: **16 checks passed, zero page errors**. Covered staff login/restoration, mandatory student password change and portal separation, staff lists/settings, empty/search states, synthetic category/book/copy/student creation, issue, controlled synthetic overdue return, finalized fine, partial/full manual payment, authenticated CSV, mobile navigation and logout/protected routes.
- Follow-up read-only browser verification: **3 checks passed** for exact-loan fine filtering, rendered finalized receipt, and required settings field validation. Library policies were not changed.
- Actual desktop and 390px mobile screenshots were inspected. Results and screenshots are kept in ignored `client/artifacts/`; synthetic UI records remain available for inspection with their transaction history. Test sessions were revoked, temporary browser profiles closed and both verification servers stopped.
- Read-only migration status passed: all three migrations applied and database schema up to date.
- Frontend dependency audit reported zero vulnerabilities at installation. Vite builds successfully; its dependency annotation notices are non-failing. Production proxy behavior, load/concurrency benchmarks and complete browser coverage of every optional mutation remain unverified.

Repeat checks from `client` with `npm run lint`, `npm test`, `npm run build`. With both local servers running, `npm run test:browser` creates fresh synthetic fixtures; `node scripts/verifyReceipt.js` checks the previous successful run without additional library-data mutations. Backend regression runs use `npm test -- --maxWorkers=1 --minWorkers=1` on this Windows environment.

The two-project Vercel configuration requires the real backend host. See the [deployment guide](docs/VERCEL_DEPLOYMENT_GUIDE.md).

## Student portal — Phase 9

Open `/student/login` on the local frontend to sign in with a seeded student's email or enrollment number. The portal includes a dashboard with borrowing capacity, eligibility and due-date tracking, a searchable grid and list catalog, current loans, borrowing history, fines, payment history, notifications, profile editing, password change, and active sessions. See the [route and API table](client/README.md#routes-and-permissions).

The portal uses the existing session-owned endpoints. The API now includes a finalized fine summary on personal loan history and links personal fine and payment rows to their books. Profile editing is limited to name and phone. Students see estimated and finalized fines separately and settle fines at the library desk. Renewals remain staff-only and reservations are deferred.

Phase 9 screenshots are in [docs/screenshots/phase-9](docs/screenshots/phase-9). Deploy the portal behind the same-origin API rewrite described below, with the actual HTTPS frontend origin configured in `CLIENT_URL`. Verify browser authentication on that deployment before release.

Phase 9 automated verification passed 32 frontend tests and 77 backend tests. Two backend integration tests require a separate `TEST_DATABASE_URL` and were skipped. Lint and builds passed for both applications.

Fourteen live browser scenarios passed across two runs with zero page errors. The main run verified login, dashboard, catalog, current and historical loans, fines, payments, notifications, profile, session restoration, staff access denial, and tablet/mobile layout. The frontend stopped before the last two checks. After restart, the follow-up verified revoking a second device, signing out the current device and rejecting protected navigation. The seeded accounts already had completed their initial password change. Test sessions were revoked and the temporary servers were stopped.

To repeat the smoke checks, run `node scripts/studentSmoke.js` from `client` with both development servers and the seeded demo accounts available. Eight screenshots were captured using demo data.

## Architecture

The server is a modular monolith. Thin HTTP controllers/route handlers call module services; services own business rules and transactions. Prisma provides PostgreSQL access through one shared client. Catalog inventory, dashboard counts and financial summaries aggregate in PostgreSQL. Pagination and report date ranges are bounded.

## Stack

Node.js, Express 4, PostgreSQL, Prisma ORM 6.19.3, Zod, Pino, Vitest, and Supertest. Security middleware includes Helmet, configured CORS, cookies, JSON limits, request IDs, redacted logging, and API rate limiting.

## Setup

1. Copy `server/.env.example` to `server/.env` only if `server/.env` does not already exist.
2. Set `DATABASE_URL` (pooled/runtime connection), `DIRECT_URL` (direct migration connection), distinct random `JWT_ACCESS_SECRET` and `JWT_REFRESH_SECRET` (at least 32 characters), exact `CLIENT_URL`, and administrator bootstrap variables. Never print or commit these values.
3. From `server`, install and validate:

```bash
npm ci
npm run db:format
npm run db:validate
npm run db:generate
```

4. Apply the committed migration history to a new development database:

```bash
npm run db:deploy
```

> The initial migration was applied on the configured Neon database after removing its UTF-8 BOM and marking the parse-failed attempt rolled back. The integrity constraints migration follows it. `npx prisma migrate status` reports the schema up to date.

## Commands

Run `npm run dev`, `npm start`, `npm run build`, `npm run db:generate`, `npm run db:validate`, `npm run db:format`, `npm run db:migrate`, `npm run db:deploy`, `npm run db:studio`, `npm test`, `npm run test:watch`, or `npm run lint` from `server`.

## Models

The Prisma schema defines User, StudentProfile, Category, Book, BookCopy, Loan, Fine, FinePayment, Reservation, Session, Notification, LibrarySettings, and AuditLog. Physical inventory derives from `BookCopy`, rather than counters on books. Fines use `Decimal(12,2)`; due dates use PostgreSQL `date` values.

```mermaid
erDiagram
  User ||--o| StudentProfile : has
  User ||--o{ Session : owns
  User ||--o{ Notification : receives
  User ||--o{ Loan : issues_or_receives
  User ||--o{ FinePayment : receives
  Category ||--o{ Book : classifies
  Book ||--o{ BookCopy : has
  Book ||--o{ Reservation : requested_for
  StudentProfile ||--o{ Loan : borrows
  StudentProfile ||--o{ Fine : owes
  StudentProfile ||--o{ Reservation : makes
  BookCopy ||--o{ Loan : circulated_in
  BookCopy ||--o{ Reservation : allocated_to
  Loan ||--o| Fine : generates
  Fine ||--o{ FinePayment : settled_by
```

## Initial endpoints

- `GET /` service descriptor
- `GET /health` uptime-only liveness check
- `GET /ready` database readiness check (503 when unavailable)
- `GET /api/v1` API descriptor

## Authentication

Staff sign in at `POST /api/v1/auth/admin/login` with email/password. Students use `POST /api/v1/auth/student/login` with email or enrollment number/password. Obtain the pre-authentication CSRF value from `GET /api/v1/auth/csrf`, then send it in `X-CSRF-Token` on state-changing requests. The browser stores access and opaque refresh tokens in HTTP-only cookies; refresh tokens are SHA-256 hashed in the Session table, rotated on refresh, and reuse revokes the session family. `GET /api/v1/auth/me`, `/sessions`, `POST /logout`, `/logout-all`, `PATCH /change-password`, and `DELETE /sessions/:id` provide session controls. Do not parallelize browser refresh requests; serialize them through one client-side refresh promise.

Create the configured first administrator with `npm run admin:create`. Reset requires typing `RESET ADMIN` at the prompt and reads `ADMIN_EMAIL` and `ADMIN_PASSWORD`. Create a librarian by setting `LIBRARIAN_NAME`, `LIBRARIAN_EMAIL`, and `LIBRARIAN_PASSWORD` in the process environment before `npm run librarian:create`. Admin bootstrap is idempotent and also initializes singleton settings. No passwords are printed. Configure long random `JWT_ACCESS_SECRET` and `JWT_REFRESH_SECRET` values before using auth endpoints. The API currently uses the access secret for signed double-submit CSRF cookies.

Login is limited to 10 attempts per IP per 15 minutes; refresh has a separate limit. Rate limiting is in memory and requires a shared store if the backend is scaled to multiple instances. Set `TRUST_PROXY=true` only behind managed Vercel ingress. Serverless instances have independent rate limiter counters. Same-origin proxy deployment should forward cookies and the CSRF header; production cookies are Secure, HttpOnly, SameSite=Lax.

## Status

## Core library API (Phases 3 and 4)

All paths below start with `/api/v1`. Authenticated accounts must complete their initial password change before using library routes. Every mutation requires the CSRF cookie/header pair. Students cannot use staff mutation routes.

| Resource | Endpoints | Access |
| --- | --- | --- |
| Students | POST/GET `/students`; GET/PATCH `/students/:id`; PATCH `/:id/status`; POST `/:id/reset-password` | Staff |
| Profile | GET/PATCH `/me/profile` | Own student profile only |
| Categories | GET/POST `/categories`; GET/PATCH/DELETE `/categories/:id` | Authenticated reads, staff writes |
| Books | GET/POST `/books`; GET/PATCH `/books/:id`; PATCH `/:id/archive`, `/:id/restore` | Authenticated catalog, staff writes |
| Copies | GET/POST `/books/:id/copies`; POST `/:id/copies/bulk`; GET `/inventory/copies`, `/inventory/copies/:id`, `/inventory/summary`; PATCH `/inventory/copies/:id`, `/:id/status` | Staff |
| Loans | POST `/loans/issue`; GET `/loans`, `/loans/overdue`, `/loans/:id`; POST `/:id/return`, `/:id/renew`, `/:id/mark-lost` | ISSUE_BOOK / RETURN_BOOK permissions |
| Fines | GET `/fines`, `/fines/:id`; GET/POST `/:id/payments`; POST `/:id/waive` | MANAGE_FINES; WAIVE_FINE (ADMIN) for waiver |
| Personal history | GET `/me/loans`, `/me/history`, `/me/fines`, `/me/payments` | Student identity from session |
| Staff history | GET `/students/:id/loans`, `/students/:id/fines` | Staff; ID is User ID |

List responses use `{success:true,message,data:{items,pagination:{page,limit,total}}}`. Default page size is 20, maximum 100. Students support `search`, `department`, `semester`, `course`, `status`, `sortBy`, `sortOrder`. Books support `search`, `categoryId`, `author`, `language`, `availability=true|false`, staff `isArchived=true|false`, and allowlisted sorting. Loan lists support `search`, `status`, `overdue=true`, `issuedFrom`, `issuedTo`, `dueFrom`, `dueTo`. Fine lists support `status` and `search`. Money is serialized as decimal strings.

Issue example: `{"enrollmentNumber":"EN001","accessionNumber":"ACC001"}` (or `studentId` = StudentProfile ID and `bookCopyId`). Return: `{"condition":"GOOD","notes":"Returned at desk"}`. Renew/mark-lost: `{"notes":"Optional staff note"}`. Payment: `{"amount":"5.00","paymentMethod":"CASH","idempotencyKey":"unique-request-key"}`. Waiver: `{"reason":"Approved by administrator"}`. Student creation accepts name/email/enrollmentNumber/department/course/semester/academicYear/admissionDate and optional phone/temporaryPassword. Generated passwords are returned once; student status and password reset revoke sessions. Self-profile updates allow only name and phone.

Policies come from LibrarySettings. Fine rates are snapshotted at issue; Kolkata calendar days determine overdue amounts, and the due date is inclusive. Returns finalize Decimal fines once. Payments cannot exceed the remaining balance; repeated identical idempotency keys return the original receipt. Critical transactions use Serializable isolation and up to three serialization-conflict attempts. Renewal is staff-only and checks account, overdue, renewal limit, fines and reservation queue. Renewal eligibility in list responses is preliminary; the mutation performs the complete policy check. Pending/ready reservations conservatively block issuance until a reservation allocation workflow is implemented. Lost books do not create invented replacement charges.

Manual inventory changes cannot assign BORROWED/RESERVED or release borrowed/reserved/lost copies. Active loans and allocated reservations block manual changes. Bulk creation is bounded to 100 and uses random request identifiers. Catalog inventory uses database aggregation, with no per-copy loading.

Combined live verification passed 41 HTTP checks on synthetic records, including password change, catalog, inventory counts, issue/duplicate issue, renewal, return/duplicate return, a controlled overdue loan, partial/full payments, payment replay/overpayment, histories, forbidden student writes, archive/restore and category deletion protection. Demo book: `86c26436-a4b9-4468-abd8-53e4f88d021d`; demo student User: `d37afc9e-f04c-4e9b-affe-1fcb637edbde`; finalized fine: `046035af-5d9d-442d-b2a2-752f59e0abdb`. No existing real records were changed. Dedicated database concurrency integration tests were not executed because TEST_DATABASE_URL is absent.

The prior Phase 4 run passed 31 automated tests and 41 live HTTP checks. The current Phase 5–6 results are below.

## Dashboards, policies and reporting (Phases 5–6)

All paths start with `/api/v1`. Mutations require CSRF; all library routes enforce session validity and mandatory password changes.

| Endpoints | Access and behavior |
| --- | --- |
| GET `/dashboard/admin`, `/dashboard/admin/activity`, `/dashboard/admin/popular-books` | Staff; actual student, inventory, loan, fine and trend aggregates |
| GET `/me/dashboard` | Student; session-owned profile, current loans, capacity, dates, estimates, finalized balances, history and alerts |
| GET/PATCH `/settings` | Staff read, ADMIN update; singleton, validated, audited; existing due dates and snapshotted fine rates retained |
| GET `/me/notifications`, `/me/notifications/unread-count` | Own notifications; page/limit, isRead and type filters |
| PATCH `/me/notifications/:id/read`, `/me/notifications/read-all` | Own notifications only; repeat marking is safe |
| GET `/reports/loans`, `/reports/overdue`, `/reports/fines`, `/reports/inventory`, `/reports/students` | Staff; relevant date, department, semester, category, status and search filters; summary totals and paginated items |
| GET `/audit-logs`, `/audit-logs/:id` | ADMIN only; date/actor/action/entity filters, read-only; arbitrary metadata excluded |

Dashboard headline counts are all-time; date filters affect activity and popular books. `from` and `to` are inclusive Kolkata dates, default trailing 31 days and maximum 366 days. Reports filter `issuedAt` for loans and `createdAt` for other resources. Decimal totals are strings. Estimated fines on active loans are separate from finalized outstanding balances and collected payments. Weekly groups start Monday; missing activity days may be filled with zeros by the frontend.

Examples: `GET /api/v1/reports/fines?fineStatus=UNPAID&limit=20`, `GET /api/v1/me/notifications?isRead=false`, `PATCH /api/v1/settings` with `{"loanDurationDays":14,"finePerDay":"5.00"}`. Report `format=csv` exports the requested page only (maximum 100); nested cells contain quoted JSON and formula prefixes are escaped. Settings updates and notification changes use the standard response envelope. Due-soon/overdue alerts are dynamic; renewals use notification type GENERAL. No scheduler or email infrastructure is needed.

## API documentation and frontend handoff

Swagger UI: `/api-docs`; OpenAPI JSON: `/api-docs.json`.

- [Frontend API contract](server/docs/FRONTEND_API_CONTRACT.md): all 77 implemented operations, request/query schemas, response projections, roles, CSRF, cookies, dates, money and errors.
- [OpenAPI artifact](server/docs/openapi.json).
- [Postman collection](server/docs/postman.collection.json): set baseUrl; CSRF response saves csrfToken; Postman cookie jar retains cookies. Fill request bodies from the contract, and replace path placeholders.
- Regenerate with `npm run docs:generate`; build also regenerates docs.

Do not invent frontend endpoints. Reservations are deferred and disabled in the API; existing pending/ready queues still block incompatible issue/renew operations. Renewal remains staff-only. Student loan-list renewal eligibility is preliminary; the mutation performs full checks.

## Demo data

Run `npm run db:seed` after `npm run admin:create`. The seed preserves the administrator and real records. Stable synthetic IDs and unique keys make reruns idempotent; existing demo accounts/passwords and circulation history are preserved.

Executed successfully twice: 2 librarians, 50 students across engineering departments, 10 categories, 100 books, 300 physical copies and 55 historical/current loans. The fixture includes 20 non-overdue active loans, 10 overdue active loans, 20 returned loans, 5 lost loans, damaged copies, paid/partial/unpaid fines, notifications and audit records. Values age naturally with the calendar; a rerun does not reset dates or user activity.

Set optional `DEMO_STUDENT_PASSWORD` and `DEMO_LIBRARIAN_PASSWORD` before first creation, or let the seed generate secure values. Retrieve them locally from `server/.local/demo-credentials.json` using your editor; never paste, log or commit this file. It has restricted local permissions and is ignored. Changing these environment variables on a rerun does not reset existing accounts.

- Active loans: `demo.student01@example.invalid`, enrollment `DEMO-V1-0001`.
- Overdue loans: `demo.student21@example.invalid`, enrollment `DEMO-V1-0021`.
- Partially paid fine: `demo.student32@example.invalid`, enrollment `DEMO-V1-0032`.
- Staff: `demo.librarian01@example.invalid`, `demo.librarian02@example.invalid`; initial password change required.

Demo students intentionally have password-change complete to demonstrate circulation. Books use synthetic authors/publisher and optional covers remain null; the frontend should supply placeholders.

## Performance preparation

Existing indexes cover role/status, enrollment uniqueness, department/semester, catalog category/archive, title/author, copy book/status, loan student/status, copy/status, status/dueDate and issuedAt, fine student/status, sessions, notifications and actor audit history. Counts, grouping and raw queries run in PostgreSQL; raw queries use Prisma parameters. New lists select safe fields and use bounded pages, without per-row queries. JSON bodies are limited to 1 MB.

Use the Neon pooled URL for runtime and direct URL for migrations; size pool connection limits for the chosen instance and workload. Contains/ILIKE searches and high-offset pagination may scan substantial data; measure real query plans before adding trigram indexes or keyset pagination. No throughput or concurrency benchmark has been claimed. In-memory rate limiting is suitable for the current single-instance MVP, not coordinated multi-instance limits.

Optional `npm run db:seed:performance -- --confirm-performance-seed` requires `PERFORMANCE_DATABASE_URL` pointing to a separate migrated disposable database and rejects the development database or any target containing non-performance accounts. `PERFORMANCE_STUDENTS` defaults to 100000, capped at 100000, inserted in batches of 500 with profiles. It is never run automatically. The safety refusal was tested; the large seed was not executed.

Optional load harness: `server/performance/library.k6.js`, 5 virtual users for 30 seconds. Install k6 separately; supply `ALLOW_LOAD_TEST=true`, dedicated `BASE_URL`, and optionally a securely supplied `ACCESS_COOKIE` for catalog reads. It otherwise checks health. No load test was run.

## Vercel deployment ? Phase 10

Use one GitHub repository with separate Vercel projects. The backend uses root `server` and Vercel?s Express integration. The frontend uses root `client`, Vite and output `dist`. Both run `npm run build`. The local backend listener remains in `src/server.js`. The Vercel entry is the Express export from `src/app.js`.

Use the existing pooled Neon connection for runtime and the direct connection for controlled Prisma CLI operations. Fill in the first rewrite destination in `client/vercel.json` with the backend production origin and set backend `CLIENT_URL` to the exact frontend production origin. Hosted deployment is pending. Follow the [Vercel deployment guide](docs/VERCEL_DEPLOYMENT_GUIDE.md) for exact settings and browser checks. See the [college project summary](docs/PROJECT_FINAL_SUMMARY.md) for architecture, workflows, tests and report screenshots.

Phase 10 passed lint and production builds for both applications. The backend passed 80 tests with two dedicated database tests skipped. The frontend passed 32. The local production-mode Express export passed Neon readiness, Swagger, secure cookies, Origin and CSRF checks, synthetic student authentication, refresh rotation, logout and revocation. Prisma status confirmed all three migrations are applied. Git ignore checks covered environment files, dependency directories, provider state, credentials and browser artifacts. This workspace currently has no Git index or remote.

## Backend Phase 5–6 verification and ongoing limitations

- Prisma 6.19.3 schema validation, Client generation, lint and build passed.
- `prisma migrate status`: all 3 migrations applied, database schema up to date. No schema/applied migration was changed in Phases 5–6.
- Automated: 74 passed, 0 failed, 2 skipped. The original 31 tests are preserved; the 2 new integration tests require a distinct TEST_DATABASE_URL with migrations and singleton settings initialized. Unit tests use fixed test secrets and do not query the development database.
- Live analytics smoke: 84 checks passed using the existing admin and synthetic demo student. Counts matched the database; both dashboards, all reports, bounded CSV, audit safety, notifications/ownership, student restrictions, Swagger and unchanged library settings passed. Temporary server closed and smoke login sessions revoked.
- The demo seed ran twice; synthetic counts were verified. No real library policies, loans or inventory records were changed.
- On this Windows sandbox, Vitest config loading needed normal parent-directory filesystem access; rerunning with that access passed. PowerShell may require `npm.cmd`/`npx.cmd` when execution policy blocks `.ps1` wrappers.
- Dedicated concurrency tests, performance load measurements and deployed reverse-proxy testing remain pending. Reservation allocation and online payments remain excluded. Frontend results are recorded above.
- Existing auth behavior retained: cookies/session lifetime remains fixed (15 minutes/7 days), while ACCESS_TOKEN_EXPIRY changes only JWT expiry. Refresh reuse detection retains the immediately previous hash; older rotated tokens are invalid but cannot trigger family lookup. Full rotation-history retention and coordinated expiry configuration remain production-hardening work.

Production rollout still needs deployment-specific configuration and the pending performance, concurrency and authentication-hardening work.

