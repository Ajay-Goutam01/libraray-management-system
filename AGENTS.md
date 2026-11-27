# Library Management System Instructions

## Objective
Build a secure, scalable PERN library system for approximately 100,000 registered students, delivered incrementally.

## Stack and architecture
- JavaScript ES modules, Node.js, Express, PostgreSQL, Prisma ORM 6.19.3.
- Modular monolith with controller → service → data-access boundaries. Keep routes thin; do not put business rules in controllers.
- No TypeScript, MongoDB, Redis, Docker, microservices, payment gateways, or frontend unless a later phase explicitly authorizes them.

## Database conventions
- PostgreSQL and Prisma are the source of truth. Use UUID primary keys, explicit relations, indexes for access patterns, and migration SQL for invariants Prisma cannot express.
- Preserve loan, fine, payment, and audit history; never add destructive cascades to those relationships.
- Inventory is derived from `BookCopy`; never add counters to `Book`.
- Fine calculations use Asia/Kolkata calendar dates. Do not store raw refresh tokens. Audit metadata must exclude credentials, tokens, and passwords.

## Security and APIs
- Validate environment and request data with Zod. Use Helmet, strict CORS, rate limiting, request IDs, structured redacted logs, and centralized errors.
- Never commit `.env` or expose credentials/internal errors.
- Success: `{ success: true, message, data }`; error: `{ success: false, message, code }`.

## Naming and testing
- Use camelCase JavaScript identifiers and Prisma fields; PascalCase models/classes; kebab-case URLs.
- Test public behavior with Vitest and Supertest without production database access. Keep `app.js` independently importable.

## Development phases
1. Backend foundation and complete database schema — complete.
2. Authentication and authorization — complete and verified against the configured development database. Database integration tests require a separate `TEST_DATABASE_URL` and must never use the development database.
3. Student, category, book and inventory APIs implemented; database aggregation and bounded validation are required conventions.
4. Core circulation implemented: issue, return, renewal, loss, Decimal fines, manual payments/waivers, student and staff histories. Combined synthetic live smoke passed 41 HTTP checks. Serializable mutation transactions must preserve student limits, copy exclusivity and payment balances. Concurrency integration tests remain unexecuted without TEST_DATABASE_URL.
5. Staff/student dashboards, singleton settings, owner-scoped notifications, reports and ADMIN audit APIs are implemented. Queries aggregate in PostgreSQL, paginate at most 100 records, and constrain reporting ranges to 366 Kolkata calendar days. CSV export is bounded and formula-safe. Estimated active fines must remain separate from finalized balances.
6. Demo seed, guarded performance seed, k6 harness, Swagger/OpenAPI, frontend contract and Postman collection are implemented. Demo seed executed twice; 50 students, 2 librarians, 10 categories, 100 books, 300 copies and 55 loans. Never expose server/.local/demo-credentials.json or reset existing demo passwords on reruns.
7. React frontend foundation implemented in client: Vite/JavaScript, Router, TanStack Query, Axios, React Hook Form/Zod, Tailwind, Radix primitives, Recharts, Lucide and Sonner. Follow server/docs/FRONTEND_API_CONTRACT.md; never invent endpoints or response fields.
8. Staff portal implemented: dashboard, students, books, categories, inventory, circulation, fines, reports, audit, settings and own notifications. ADMIN and LIBRARIAN share the shell; audit/settings/waivers remain ADMIN-only. Reservation allocation remains deferred; renewal is staff-only.
9. Student portal implemented. Preserve student-owned dashboard, catalog access, current loans and history, fines and payment history, notification counts and actions, permitted profile edits, and current/other session controls. Use the existing authentication and role gates.

## Frontend conventions
- Feature modules live in client/src/features; use shared forms, tables, dialogs and query hooks. Use bounded server pagination and debounced cancellable searches, never fetch the entire student population.
- Use relative /api/v1 requests with cookies. Vite proxies to localhost:5000; open localhost:5173 to match CLIENT_URL. Never put secrets in VITE variables or tokens/passwords in browser storage.
- Keep CSRF acquisition and single-flight refresh in lib/api.js. Retry authentication at most once only for missing/expired access credentials; do not refresh permission, validation or login failures. Clear cached data on authentication changes.
- Temporary student credentials belong only in a transient dialog, not query/mutation caches. Keep payment idempotency keys stable for retries of the same attempt; server Decimal amounts and policy decisions remain authoritative.
- Display Kolkata dates and INR; keep estimates distinct from finalized fines. Return receipts query fines by exact loanId. Inventory counts remain aggregated in PostgreSQL.
- Validate forms against the backend contract. Regenerate server docs then run client npm run sync:contract after relevant contract changes. Keep loading, error, empty and permission states usable on mobile and keyboard.
- Run client lint, test and build plus relevant backend regressions. Browser scripts use a fresh ephemeral profile and clearly identified synthetic records only; revoke test sessions and stop temporary servers afterward. Do not deploy without authorization.

## Current verification
- Phase 10 passed 80 backend tests, 32 frontend tests, both lints and both builds. Two tests requiring TEST_DATABASE_URL were skipped. Local production-mode API checks passed for Neon readiness, Swagger, CSRF, cookie flags, synthetic student authentication, refresh rotation and logout revocation. All three migrations are applied. Hosted Vercel verification awaits the project domains.
- Phase 9 passed 32 frontend tests, 77 backend tests and 14 live browser scenarios across the main run and follow-up. Two dedicated-database tests remain skipped because TEST_DATABASE_URL is absent. Both lint and build commands passed. Eight synthetic-data screenshots are in docs/screenshots/phase-9. Verification sessions were revoked and temporary servers stopped.
- Phases 7–8 final checks: client 25 tests passed; server 76 passed and 2 dedicated-database tests skipped (TEST_DATABASE_URL absent). Both lint and build commands passed; Prisma 6.19.3 generation/validation passed during backend build. No schema or applied migration changed.
- Browser smoke passed 16 end-to-end checks with zero page errors, covering both login portals, mandatory password change, staff reads, synthetic catalog/student creation, issue/return, finalized fine and partial/full payments, CSV, mobile navigation and logout. Desktop/mobile screenshots are in ignored client/artifacts. Synthetic records retain their transaction history; real records and library policies were not changed.
- Three additional read-only browser checks passed for exact-loan fine retrieval, rendered finalized receipt and required settings fields. The only backend integration fixes are inventory search and optional fine loanId filtering; both have regression coverage.
- Final read-only migration status confirmed all three migrations applied and schema up to date. Browser verification sessions were revoked and temporary frontend/backend servers stopped.
- Dedicated-database concurrency checks and deployed reverse-proxy verification remain future work. See README for the existing backend authentication limitations.
- Phase 5–6: 74 automated tests passed, 0 failed, 2 dedicated-database tests skipped because TEST_DATABASE_URL is absent. Original 31 tests preserved. Use test-only secrets for unit tests.
- 84 live analytics smoke checks passed; synthetic notification changes only, library settings unchanged, temporary server stopped and verification sessions revoked.
- Prisma 6.19.3 validate/generate, lint, build passed; all 3 migrations up to date. Do not modify applied migrations; any future migration must sort after the existing future-dated integrity migration.
- Performance/concurrency benchmarks and deployed proxy checks have not been executed. Do not claim 100,000 concurrent users or measured performance.

## Handoff conventions
- Regenerate API documentation with npm run docs:generate when route contracts change. OpenAPI has explicit response selections; do not expose Prisma secrets or arbitrary audit metadata.
- Phase 10 deployment target is two Vercel projects in a single repository. Use `server/src/app.js` as the Express function entry and keep the local listener separate. Do not run migrations inside a function or deploy without authorization. Set up the pooled Neon URL, exact frontend Origin, no-store API proxy, CSRF and secure host-only cookies as documented in docs/VERCEL_DEPLOYMENT_GUIDE.md.
- Large performance seeds require a separate database plus explicit safety flag. Database integration tests must reject the development database. Never reset or use db push.

Do not rewrite working modules unnecessarily. Update this file when a phase materially changes.
