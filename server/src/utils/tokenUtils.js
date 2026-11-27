import jwt from 'jsonwebtoken';
import { randomBytes, randomUUID, createHash } from 'node:crypto';
import { env } from '../config/env.js';
export const hashToken = (token) => createHash('sha256').update(token).digest('hex');
export function accessToken(user, sessionId) { return jwt.sign({ role: user.role, sid: sessionId, jti: randomUUID() }, env.JWT_ACCESS_SECRET, { subject: user.id, expiresIn: env.ACCESS_TOKEN_EXPIRY, issuer: 'library-management-system', audience: 'library-management-system-client', algorithm: 'HS256' }); }
export const refreshToken = () => randomBytes(48).toString('base64url');
export function verifyAccessToken(token) { return jwt.verify(token, env.JWT_ACCESS_SECRET, { algorithms: ['HS256'], issuer: 'library-management-system', audience: 'library-management-system-client' }); }
export function verifyRefreshToken(token) { return jwt.verify(token, env.JWT_REFRESH_SECRET, { algorithms: ['HS256'], issuer: 'library-management-system', audience: 'library-management-system-refresh' }); }
export function signedRefreshToken(sessionId, family) { return jwt.sign({ sid: sessionId, family, jti: randomUUID(), nonce: randomBytes(16).toString('hex') }, env.JWT_REFRESH_SECRET, { subject: sessionId, expiresIn: env.REFRESH_TOKEN_EXPIRY, issuer: 'library-management-system', audience: 'library-management-system-refresh', algorithm: 'HS256' }); }
