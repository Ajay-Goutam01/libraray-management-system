# Libra — Library Management System

## Purpose and scope

Libra supports a college library’s catalog, physical copies, member accounts, circulation and manual fine settlements. Staff operate a dedicated portal. Students can browse the catalog and see their own borrowing, fines, payments, notifications and sessions. The architecture targets 100,000 registered students. Capacity at that scale and simultaneous-user throughput have not been benchmarked.

## Stack and architecture

JavaScript ES modules run a React/Vite client and an Express API. The frontend uses React Router, TanStack Query, Axios, React Hook Form, Zod, Tailwind and Radix UI. The API separates routes, services and data access. PostgreSQL on Neon stores the records and Prisma 6.19.3 manages the schema and transactions. Vitest, Supertest and Playwright cover automated and browser checks.

```mermaid
flowchart LR
    B["Browser"] --> F["Vercel frontend · client"]
    F -->|"/api/v1, same-origin rewrite"| A["Vercel Express function · server"]
    A -->|"Pooled connection"| P["Existing Neon PostgreSQL"]
    M["Operator runs Prisma CLI"] -->|"Direct connection"| P
```

| Area | Models and responsibilities |
| --- | --- |
| Identity | User, StudentProfile and Session represent accounts, academic identity and revocable sessions. |
| Catalog | Category, Book and BookCopy classify titles and track individual copies. Availability derives from physical-copy status. |
| Circulation | Loan records the issue, due date, return and loss status. Reservation stores the deferred workflow’s data model. |
| Finance | Fine and FinePayment record finalized charges, waivers and staff-recorded payments. Amounts use PostgreSQL Decimal values. |
| Operations | LibrarySettings holds one policy record. Notification and AuditLog record user updates and staff actions. |

## Access and workflows

| Role | Implemented access |
| --- | --- |
| ADMIN | Manage students, catalog, copies, circulation and payments. View reports and audit logs, update settings, and waive fines. |
| LIBRARIAN | Manage students, catalog, copies, circulation and payments. Read staff dashboards, reports and library policies. |
| STUDENT | Browse non-archived books. Read owned dashboard, loans, history, fines and payments. Manage owned notifications and sessions and edit name and phone. |

The API contract documents 77 operations, including system health, authentication, catalog and inventory, circulation, finance, student records, policies and reporting. [API contract](../server/docs/FRONTEND_API_CONTRACT.md)

Staff and student sign-in use separate endpoints. Writes require a signed CSRF cookie and matching header. Authentication uses host-only HTTP-only access and refresh cookies with Secure and SameSite=Lax in production. The client shares refresh work between requests. Refresh rotation replaces the token, and logout revokes the session and clears its cookies. Temporary passwords require a password change before library access.

Staff select an eligible student and an available copy. Issuance checks the borrowing limit, account status, overdue restrictions, outstanding fines and conflicting reservation data. A transaction creates the loan, snapshots the daily fine rate, marks the copy borrowed and creates a notification and audit record. Return closes the loan, updates copy condition and availability, and finalizes any overdue fine. The return date and inclusive due date use Asia/Kolkata calendar days. Each late day uses the rate captured at issue. Active estimates and finalized balances are presented separately. Staff record payments manually, with idempotency and overpayment protection.

## Installation and verification

Use Node.js 22.12+ or 24. Run `npm ci` in `server` and `client`. Configure `server/.env` using the names in `server/.env.example`. Keep the existing Neon database and migration history. Start the backend with `npm run dev` from `server` and the frontend with `npm run dev` from `client`. Visit `http://localhost:5173/admin/login` or `http://localhost:5173/student/login`.

| Check | Result |
| --- | --- |
| Backend | 80 tests passed and 2 dedicated-database tests skipped. Lint, production build, Prisma validation and client generation passed. |
| Frontend | 32 tests passed. Lint and production build passed. |
| Neon | Read-only Prisma status confirmed all three migrations applied and the schema up to date. |
| Local production-mode API | Verified the Express export with the existing Neon database. Health, readiness, API and Swagger routes responded. A synthetic student session verified Secure cookie flags, exact-origin CORS, CSRF rejection, role denial, refresh rotation, cookie clearing and server-side revocation. |
| Student browser checks | Phase 9 verified 14 scenarios using seeded synthetic accounts over two local runs. |
| Hosted deployment | Pending provider setup and project domains. The Vercel production URLs and hosted browser results are pending. |

The deployment guide covers project roots, public URLs, environment configuration, build commands, the external rewrite, and post-deployment verification. [Vercel deployment guide](VERCEL_DEPLOYMENT_GUIDE.md)

## College report screenshots

Eight genuine Phase 9 screenshots with synthetic records are in [screenshots/phase-9](screenshots/phase-9): `dashboard-desktop.png`, `dashboard-mobile.png`, `catalog-desktop.png`, `catalog-mobile.png`, `book-detail.png`, `borrowed-books.png`, `fines.png` and `profile.png`.

## Known limitations and future scope

- Reservations are deferred. Renewal is handled by library staff. Fine settlements remain manual.
- Dedicated database concurrency tests require `TEST_DATABASE_URL`. Load benchmarks are pending.
- Serverless instances maintain separate in-memory rate limit counters. Shared enforcement and hosted proxy verification remain future work.
- Refresh reuse detection retains the immediately previous token hash. Longer reuse history and coordinated expiry configuration are future authentication hardening.
