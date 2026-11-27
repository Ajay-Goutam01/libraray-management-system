import { ApiError } from '../utils/ApiError.js';
import { ACCESS_COOKIE } from '../utils/cookieUtils.js';
import { verifyAccessToken } from '../utils/tokenUtils.js';
import { prisma } from '../config/database.js';
export async function authenticate(req, _res, next) {
  try {
    const token = req.cookies?.[ACCESS_COOKIE];
    if (!token) throw new ApiError(401, 'Authentication required', 'UNAUTHENTICATED');
    let claims; try { claims = verifyAccessToken(token); } catch (e) { throw new ApiError(401, e.name === 'TokenExpiredError' ? 'Access token expired' : 'Invalid access token', e.name === 'TokenExpiredError' ? 'TOKEN_EXPIRED' : 'INVALID_TOKEN'); }
    const session = await prisma.session.findFirst({ where: { id: claims.sid, userId: claims.sub, revokedAt: null, expiresAt: { gt: new Date() } }, select: { id: true, user: { select: { id: true, name: true, email: true, role: true, status: true, mustChangePassword: true } } } });
    if (!session) throw new ApiError(401, 'Session is no longer valid', 'SESSION_REVOKED');
    if (session.user.status !== 'ACTIVE') throw new ApiError(403, 'Account is unavailable', 'FORBIDDEN');
    req.user = { ...session.user, sessionId: session.id }; next();
  } catch (e) { next(e); }
}
