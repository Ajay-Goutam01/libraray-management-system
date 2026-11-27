import rateLimit from 'express-rate-limit';
export const apiRateLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 1000, standardHeaders: 'draft-7', legacyHeaders: false, message: { success: false, message: 'Too many requests, please try again later.', code: 'RATE_LIMITED' } });
const authMessage = { success: false, message: 'Too many authentication attempts. Try again later.', code: 'RATE_LIMIT_EXCEEDED' };
export const loginRateLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 10, standardHeaders: 'draft-7', legacyHeaders: false, message: authMessage });
export const refreshRateLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 30, standardHeaders: 'draft-7', legacyHeaders: false, message: authMessage });
