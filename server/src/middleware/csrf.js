import { randomBytes, createHmac, timingSafeEqual } from 'node:crypto';
import { env } from '../config/env.js';
import { ApiError } from '../utils/ApiError.js';
const cookieName = 'library_csrf';
function signature(nonce) { const key = env.JWT_ACCESS_SECRET || 'development-csrf-secret-change-before-prod'; return createHmac('sha256', key).update(nonce).digest('hex'); }
export function issueCsrf(req, res) { const nonce = randomBytes(24).toString('hex'); const token = `${nonce}.${signature(nonce)}`; res.cookie(cookieName, token, { httpOnly: false, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', path: '/' }); return token; }
export function csrfProtection(req, _res, next) {
  if (!['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method)) return next();
  const origin = req.get('origin'); if (origin && origin !== env.CLIENT_URL) return next(new ApiError(403, 'Request origin is not allowed', 'CSRF_INVALID'));
  const cookie = req.cookies?.[cookieName]; const header = req.get('x-csrf-token');
  if (!cookie || !header || cookie !== header) return next(new ApiError(403, 'CSRF validation failed', 'CSRF_INVALID'));
  const [nonce, sig] = cookie.split('.'); const expected = signature(nonce || '');
  if (!sig || sig.length !== expected.length || !timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return next(new ApiError(403, 'CSRF validation failed', 'CSRF_INVALID'));
  next();
}
