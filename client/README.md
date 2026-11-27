# Libra frontend

React/Vite JavaScript staff and student workspaces for the Library Management System API. Authentication uses HTTP-only cookies.

## Local startup

Use Node 22.12+ or the installed Node 24 runtime. Install dependencies separately in `server` and `client` with `npm ci`. Preserve the existing `server/.env`.

```sh
# Terminal 1, from server/
npm run dev
# Terminal 2, from client/
npm run dev
```

Open **http://localhost:5173/admin/login** or **http://localhost:5173/student/login**. The backend should use `CLIENT_URL=http://localhost:5173` for this local origin. Vite binds to loopback and proxies `/api`, `/health` and `/ready` to port 5000. `client/.env.example` documents optional `VITE_API_URL=/api/v1` and `BACKEND_PROXY_TARGET`. Do not put database URLs or secrets into any `VITE_*` variable.

On Windows, use `npm.cmd` if execution policy blocks npm's PowerShell wrapper.

## Architecture

- `src/app`: protected route tree, route-level lazy loading.
- `src/features`: staff and student features, with reusable authentication and notification pages.
- `src/layouts`: separate staff and student shells with responsive navigation and mobile drawers.
- `src/components`: accessible Radix dialogs, form fields, confirmations, search, paginated tables, statuses, receipts and loading/error/empty states.
- `src/lib/api.js`: credentialed Axios, signed double-submit CSRF, serialized refresh and normalized error messages.
- `src/hooks/useResource.js`: cancellable queries, feature/path query keys, debounced search, bounded filters and mutation invalidation.
- `src/lib/contracts.json`: request schemas copied from the backend OpenAPI document, converted to Zod validators by `forms.js`. `npm run sync:contract` refreshes this snapshot; review field definitions when API contracts change.

React Router handles navigation, TanStack Query handles server state, React Hook Form/Zod handle inputs, Recharts provides actual-data charts, Lucide supplies icons, and Sonner displays feedback. Tailwind 4 and shared design styles use the navy/blue institutional palette. Vendor groups and feature routes are split into separate production bundles.

## Routes and permissions

| Routes | Access |
| --- | --- |
| `/admin/login`, `/student/login` | Public portal-specific sign-in |
| `/change-password` | Authenticated; mandatory when required |
| `/admin` | ADMIN and LIBRARIAN dashboard |
| `/admin/students`, `/admin/students/:id` | Staff list/create/edit/status/reset, borrowing and fine history |
| `/admin/books`, `/admin/books/:id` | Staff catalog/create/edit/archive/restore and copy creation |
| `/admin/categories` | Staff category create/edit/delete |
| `/admin/inventory`, `/admin/inventory/:id` | Staff copy search, condition and permitted status changes |
| `/admin/issue`, `/admin/return` | Staff circulation workflows with server receipts |
| `/admin/loans`, `/admin/overdue`, `/admin/history`, `/admin/loans/:id` | Staff loan lists/detail, return/renew/lost actions |
| `/admin/fines`, `/admin/fines/:id` | Staff manual partial/full payments; ADMIN-only waiver |
| `/admin/reports` | Staff bounded reports and authenticated CSV export |
| `/admin/notifications` | Own notification list/read actions |
| `/admin/audit`, `/admin/settings` | ADMIN only |
| `/student` | Student dashboard using `/me/dashboard` |
| `/student/books`, `/student/books/:id` | Student catalog and details using `/books`, `/categories` and `/books/:id` |
| `/student/loans`, `/student/history` | Own current loans, dates and borrowing history using `/me/loans` and `/me/history` |
| `/student/fines`, `/student/payments` | Own fines and manual settlements using `/me/fines` and `/me/payments` |
| `/student/notifications` | Own notification listing, unread count and read actions using `/me/notifications` |
| `/student/profile` | Own profile using GET/PATCH `/me/profile`. Name and phone are editable |
| `/student/sessions` | Own sessions using `/auth/sessions`. Ending the current session uses standard logout |
| `/unauthorized`, unmatched routes | Access restriction / not-found presentation |

Frontend restrictions improve usability; the backend remains authoritative. No reservation allocation or student renewal controls are exposed. Policy changes explicitly preserve existing due dates and snapshotted fine rates.

## Authentication and data integrity

The client gets `/auth/csrf` before mutations and refreshes CSRF after login. Mutation headers carry `X-CSRF-Token`; HTTP-only auth cookies stay under browser control. Requests retry authentication only for expired/missing access credentials, once, using a single shared refresh promise. Invalid credentials, revoked sessions, permission failures and validation errors do not cause automatic authentication refresh. A stale CSRF rejection refreshes only the CSRF token once. Logout refreshes an expired access session if necessary so the server can revoke it. Network failures during logout remain visible rather than claiming successful revocation.

Query caches are cleared on authentication changes. Temporary student passwords are displayed once in a transient dialog and never stored in query caches or browser storage. Payments hold a stable idempotency key in memory for the same form attempt, including network retries; changing the payload creates a new attempt. After an uncertain payment result, retry the same open form before closing it, or check payment history first.

Loan issuance uses StudentProfile.id, while student detail/history routes use User.id. The issue receipt displays the server's due date. Return receipts retrieve the finalized fine with the exact `GET /fines?loanId=...&limit=1` filter, never treating the estimated amount as authoritative or relying on the first page of history. Financial input comparisons use integer paise; server Decimal balances are authoritative. Dates and event timestamps use Asia/Kolkata; database date-only values retain their calendar date independently of browser timezone.

## Verification commands

```sh
npm run lint
npm test
npm run build
# With backend and Vite running, and configured ADMIN credentials:
npm run test:browser
```

Unit tests mock network access and cover refresh serialization, CSRF, logout, role guards, forms, pagination, confirmations and payment retry keys. The browser script launches a new ephemeral headless Chrome profile, not an existing user profile. It uses configured administrator credentials internally, creates distinctly named `UI-*` synthetic records, exercises the frontend, and saves screenshots/results to ignored `client/artifacts/`. It never prints credentials, saves browser auth state, changes real library settings or deletes real records. Its controlled overdue fixture changes only the loan created by that same run, after checking the synthetic note and student ID. Test records and their transaction history remain in the development database for inspection. Browser contexts and their test login sessions are closed/revoked in `finally`.

The browser scripts require installed Chrome. With both development servers running, `node scripts/studentSmoke.js` uses seeded demo students for the student portal checks. It may add and mark notifications for a verified synthetic account. The sign-in credentials are read locally, and screenshots go to `docs/screenshots/phase-9/` at the repository root. Unit tests do not require PostgreSQL. See the root README for the latest results.

For Phase 9, 32 frontend tests passed and lint and the production build succeeded. Fourteen browser scenarios passed across the main and follow-up runs. Eight report screenshots cover the dashboard and catalog on desktop and mobile, book details, current loans, fines and profile.

## Deployment preparation

Configure the frontend Vercel project with root `client`, framework Vite and output `dist`. Set `VITE_API_URL=/api/v1`. In `vercel.json` replace the first rewrite's placeholder origin with the actual backend Vercel production origin. Keep `/api/:path*` ahead of the SPA fallback and set backend `CLIENT_URL` to the exact frontend HTTPS origin. Follow the [Vercel deployment guide](../docs/VERCEL_DEPLOYMENT_GUIDE.md) for project settings, authentication checks and deployment order.
