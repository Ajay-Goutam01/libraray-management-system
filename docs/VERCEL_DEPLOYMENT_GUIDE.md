# Deploy Libra on Vercel

Use one GitHub repository, two Vercel projects and the existing Neon PostgreSQL database. Each Vercel project points to a different root directory in the same repository. Use the Node.js runtime for the backend Prisma client.

| Setting | Backend project | Frontend project |
| --- | --- | --- |
| Root Directory | `server` | `client` |
| Framework Preset | Express (auto-detected) | Vite |
| Node.js | 24.x | 24.x |
| Install Command | `npm ci --include=dev` | `npm ci --include=dev` |
| Build Command | `npm run build` | `npm run build` |
| Output Directory | Framework default, leave override off | `dist` |
| Entry | `src/app.js` default Express export | Vite `index.html` and React Router |
| Function region | Select a region near the existing Neon compute | Static frontend |
| Function duration | Start with 30 seconds in the backend project's Functions settings if available | Not applicable |

Vercel discovers the backend entry directly. The backend local commands still start `src/server.js` with a TCP listener. The function export does not bind a port or run migrations. The backend build generates Prisma Client 6.19.3, validates the schema and regenerates the OpenAPI assets. [Express on Vercel](https://vercel.com/docs/frameworks/backend/express) · [Function duration settings](https://vercel.com/docs/functions/configuring-functions/duration)

## Environment variables

Set these in the **backend** project's Production environment:

| Name | Value or purpose |
| --- | --- |
| `DATABASE_URL` | Existing Neon **pooled** URL. Use the existing database and the `-pooler` endpoint with TLS, typically `sslmode=require`. Keep any existing provider options. |
| `DIRECT_URL` | Existing Neon **direct** URL for Prisma CLI checks and future migrations. It references the same database. |
| `JWT_ACCESS_SECRET` | Private, cryptographically random secret of at least 32 characters. Signs access tokens and CSRF cookies. |
| `JWT_REFRESH_SECRET` | Separate private random secret of at least 32 characters. Keep the configured value private. |
| `CLIENT_URL` | The exact HTTPS production frontend origin assigned to the frontend project, with no path or trailing slash. |
| `NODE_ENV` | `production` |
| `TRUST_PROXY` | `true` for the managed Vercel ingress. Express trusts one hop. Confirm rate limiter behavior through the actual proxy and do not increase the hop count to work around a shared upstream IP. |

Keep Vercel’s automatic system environment variables enabled. The Vercel runtime reuses a Prisma client and supplies default URL options `connection_limit=1`, `connect_timeout=10` and `pool_timeout=10`. These apply per client. Explicit URL options take precedence, so use `connection_limit=1` when preparing the runtime URL unless you have a measured reason to set another value. Keep `DIRECT_URL` direct for migrations. [Prisma 6 database connections](https://www.prisma.io/docs/orm/v6/prisma-client/setup-and-configuration/databases-connections) · [Vercel forwarding headers](https://vercel.com/docs/headers/request-headers)

Optional server settings include `LOG_LEVEL` (default `info`), `BCRYPT_ROUNDS` (12), `APP_TIMEZONE` (`Asia/Kolkata`), `ACCESS_TOKEN_EXPIRY` (`15m`) and `REFRESH_TOKEN_EXPIRY` (`7d`). Keep the default token lifetime settings for the demo because the cookie and session lifetimes are fixed. `PORT` applies to local listeners only. `TEST_DATABASE_URL` is for an isolated integration database. `ADMIN_*`, `LIBRARIAN_*`, `DEMO_*\_PASSWORD` and `PERFORMANCE_DATABASE_URL` are local provisioning or test inputs. The existing database already contains the demo and administrator records.

Set only `VITE_API_URL=/api/v1` in the **frontend** project. The production bundle fixes that relative path. `BACKEND_PROXY_TARGET` configures Vite's development proxy locally. Keep all database connections, signing keys and account credentials in the server environment.

## Order of deployment

1. Initialize or connect the workspace to a single private GitHub repository. Review `git status --short --ignored` and `git ls-files` before the first commit and push. Verify that `server/.env`, `server/.local`, `node_modules`, browser state, credentials, generated logs and temporary artifacts are absent from the index.
2. Sign in to Vercel and allow access to that GitHub repository. Import it twice with the roots from the table. Create or select the frontend project first in the dashboard so you know its reserved production domain. The frontend requires a second deployment if its initial deployment used the rewrite placeholder.
3. Configure the backend Production variables, including the assigned frontend origin, and deploy the backend project. Run read-only `npx prisma migrate status` from `server` using the intended Neon configuration. The existing database has three applied migrations. For future pending migrations, use one controlled `npm run db:deploy` outside the function before deploying code that requires them.
4. Copy the actual **backend production origin** from Vercel to `client/vercel.json`. Replace only `https://replace-with-vercel-backend.invalid` in the first rewrite destination. Keep the suffix and API rule order:

   ```json
   {
     "source": "/api/:path*",
     "destination": "https://<actual-backend-project>.vercel.app/api/:path*"
   }
   ```

   The result forwards `/api/v1/auth/me` to `/api/v1/auth/me` on the backend. The following SPA rule serves direct React Router navigation while excluding API paths and built assets. Use the backend project’s reachable production domain as the rewrite destination. Deployment protection must permit the frontend proxy to reach that domain. [Vercel external rewrites](https://vercel.com/docs/routing/rewrites)
5. Commit the public rewrite host, push the reviewed commit and deploy the frontend. If its final production origin differs from the one reserved earlier, update the backend `CLIENT_URL` and redeploy the backend. A Vercel preview URL is a different origin and requires its own deliberately configured environment for authentication.

## Authentication and operational checks

- Open backend `/health`, `/ready`, `/api/v1`, `/api-docs/`, `/api-docs.json` and `/api/v1/auth/csrf`. Check the expected HTTP 200 responses and confirm that `/ready` reaches Neon. Confirm builds, routing, and request IDs in backend logs while keeping cookie values and secrets private.
- Open frontend `/admin/login` and `/student/login`, then reload a protected nested route after signing in. In browser developer tools check that API requests target the frontend origin and API failures remain JSON responses. Frontend `/api/v1/auth/csrf` should respond without CDN caching. Check the proxied response headers without saving HAR or authentication state.
- The production access cookie is Secure, HttpOnly and SameSite=Lax on `/`. The refresh cookie uses the same flags on `/api/v1/auth`. Both are host-only. The signed CSRF cookie is Secure and SameSite=Lax with a matching `X-CSRF-Token` header on writes. Check `Set-Cookie` forwarding and confirm that the original frontend Origin reaches Express. CORS allows the exact `CLIENT_URL`. A mismatched Origin or missing CSRF header must receive 403.
- Sign in with synthetic staff and student accounts. Verify session restoration, representative lists, student staff-route rejection, then access refresh and rotation. In a test browser remove only the access cookie to trigger session refresh, and check that the refresh cookie changes without copying its value. Sign out and verify both auth cookies disappear and the protected endpoint returns 401. Test session revocation with two isolated synthetic sessions.
- Express intake remains limited to 1 MB for JSON and URL-encoded requests. Oversized request bodies receive 413. Vercel applies its own invocation and payload limits. The existing in-memory rate limiter is **per warm instance**. It provides no shared quota across serverless instances and proxied clients may share a limiter IP. Verify real ingress behavior before depending on distributed abuse protection. [Vercel function limits](https://vercel.com/docs/functions/limitations)

For development, use Node 22.12+ or Node 24, run `npm ci` in both project roots, then run `npm run dev` in each. Open the frontend at the development origin described in [client/README.md](../client/README.md).
