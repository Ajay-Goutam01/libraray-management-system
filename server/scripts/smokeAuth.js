import http from 'node:http';
import app from '../src/app.js';
import { env } from '../src/config/env.js';

const server = http.createServer(app);
const cookies = new Map();
function capture(response) {
  for (const value of response.headers.getSetCookie?.() || []) { const [pair] = value.split(';'); const index = pair.indexOf('='); cookies.set(pair.slice(0, index), pair.slice(index + 1)); }
}
function cookieHeader() { return [...cookies].map(([key, value]) => `${key}=${value}`).join('; '); }
async function request(base, path, options = {}) {
  const headers = { ...(options.headers || {}) }; if (cookies.size) headers.cookie = cookieHeader();
  const response = await fetch(`${base}${path}`, { ...options, headers }); capture(response); return response;
}
try {
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address(); const base = `http://127.0.0.1:${address.port}`;
  const csrf = await request(base, '/api/v1/auth/csrf'); const csrfBody = await csrf.json();
  const missingCsrf = await request(base, '/api/v1/auth/admin/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: env.ADMIN_EMAIL, password: env.ADMIN_PASSWORD }) });
  const badPassword = await request(base, '/api/v1/auth/admin/login', { method: 'POST', headers: { 'content-type': 'application/json', 'x-csrf-token': csrfBody.data.csrfToken }, body: JSON.stringify({ email: env.ADMIN_EMAIL, password: 'invalid-password-value' }) });
  const login = await request(base, '/api/v1/auth/admin/login', { method: 'POST', headers: { 'content-type': 'application/json', 'x-csrf-token': csrfBody.data.csrfToken }, body: JSON.stringify({ email: env.ADMIN_EMAIL, password: env.ADMIN_PASSWORD }) }); const loginBody = await login.json();
  const authCsrf = await request(base, '/api/v1/auth/csrf'); const authCsrfBody = await authCsrf.json();
  const me = await request(base, '/api/v1/auth/me'); const meBody = await me.json();
  const refresh = await request(base, '/api/v1/auth/refresh', { method: 'POST', headers: { 'x-csrf-token': authCsrfBody.data.csrfToken } });
  const afterRefresh = await request(base, '/api/v1/auth/me');
  const logout = await request(base, '/api/v1/auth/logout', { method: 'POST', headers: { 'x-csrf-token': authCsrfBody.data.csrfToken } });
  const afterLogout = await request(base, '/api/v1/auth/me');
  const sensitive = JSON.stringify(loginBody).includes('passwordHash') || JSON.stringify(loginBody).includes('refreshToken');
  const result = { csrf: csrf.status, missingCsrf: missingCsrf.status, incorrectPassword: badPassword.status, login: login.status, loginErrorCode: loginBody.code, cookiesSet: cookies.has('library_access') && cookies.has('library_refresh'), adminRole: meBody.data?.user?.role, me: me.status, refresh: refresh.status, afterRefresh: afterRefresh.status, logout: logout.status, afterLogout: afterLogout.status, sensitiveFieldsExposed: sensitive };
  console.log(JSON.stringify(result));
  if (!(result.csrf === 200 && result.missingCsrf === 403 && result.incorrectPassword === 401 && result.login === 200 && result.cookiesSet && result.adminRole === 'ADMIN' && result.me === 200 && result.refresh === 200 && result.afterRefresh === 200 && result.logout === 200 && result.afterLogout === 401 && !result.sensitiveFieldsExposed)) process.exitCode = 1;
} finally { await new Promise((resolve) => server.close(resolve)); }
