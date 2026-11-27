const production = process.env.NODE_ENV === 'production';
const common = { httpOnly: true, secure: production, sameSite: 'lax' };
export const ACCESS_COOKIE = 'library_access';
export const REFRESH_COOKIE = 'library_refresh';
export const REFRESH_PATH = '/api/v1/auth';
export function setAuthCookies(res, access, refresh) { res.cookie(ACCESS_COOKIE, access, { ...common, path: '/', maxAge: 15 * 60 * 1000 }); res.cookie(REFRESH_COOKIE, refresh, { ...common, path: REFRESH_PATH, maxAge: 7 * 24 * 60 * 60 * 1000 }); }
export function clearAuthCookies(res) { res.clearCookie(ACCESS_COOKIE, { ...common, path: '/' }); res.clearCookie(REFRESH_COOKIE, { ...common, path: REFRESH_PATH }); }
