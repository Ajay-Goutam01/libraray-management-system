import { randomUUID } from 'node:crypto';
import { prisma } from '../../config/database.js';
import { refreshToken, hashToken, accessToken } from '../../utils/tokenUtils.js';
import { ApiError } from '../../utils/ApiError.js';
export async function createSession(user, req) {
  const id = randomUUID(); const family = randomUUID(); const refresh = refreshToken();
  const expiresAt = new Date(Date.now() + 7 * 86400000);
  await prisma.session.create({ data: { id, userId: user.id, tokenFamily: family, refreshTokenHash: hashToken(refresh), expiresAt, userAgent: req.get('user-agent')?.slice(0, 1000) } });
  return { sessionId: id, access: accessToken(user, id), refresh };
}
export async function rotateSession(rawToken) {
  if (!rawToken || typeof rawToken !== 'string') throw new ApiError(401, 'Invalid refresh token', 'INVALID_TOKEN');
  const hash = hashToken(rawToken); const next = refreshToken(); const nextHash = hashToken(next);
  const result = await prisma.$transaction(async (tx) => {
    const session = await tx.session.findFirst({ where: { OR: [{ refreshTokenHash: hash }, { previousTokenHash: hash }] }, include: { user: { select: { id: true, role: true, status: true } } } });
    if (!session) return { error: 'INVALID_TOKEN' };
    if (session.previousTokenHash === hash) {
      await tx.session.updateMany({ where: { tokenFamily: session.tokenFamily, revokedAt: null }, data: { revokedAt: new Date() } });
      return { error: 'SESSION_REVOKED' };
    }
    if (session.expiresAt <= new Date() || session.revokedAt || session.user.status !== 'ACTIVE') return { error: 'SESSION_REVOKED' };
    const updated = await tx.session.updateMany({ where: { id: session.id, refreshTokenHash: hash, revokedAt: null }, data: { previousTokenHash: hash, refreshTokenHash: nextHash, rotatedAt: new Date() } });
    if (!updated.count) return { error: 'INVALID_TOKEN' };
    return { user: session.user, sessionId: session.id };
  }, { isolationLevel: 'Serializable' });
  if (result.error) throw new ApiError(401, result.error === 'SESSION_REVOKED' ? 'Session is no longer valid' : 'Invalid refresh token', result.error);
  return { ...result, access: accessToken(result.user, result.sessionId), refresh: next };
}
export async function cleanupExpiredSessions() { return prisma.session.deleteMany({ where: { expiresAt: { lt: new Date(Date.now() - 30 * 86400000) } } }); }
