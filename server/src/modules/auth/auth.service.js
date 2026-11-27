import { prisma } from '../../config/database.js';
import { ApiError } from '../../utils/ApiError.js';
import { DUMMY_PASSWORD_HASH, verifyPassword, hashPassword, passwordIsValid } from '../../utils/passwordUtils.js';
import { createSession, rotateSession } from './session.service.js';
async function login(user, password, req, role, student) {
  const valid = await verifyPassword(password, user?.passwordHash || DUMMY_PASSWORD_HASH);
  if (!user || !valid || user.role !== role || user.status !== 'ACTIVE' || (role === 'STUDENT' && !student)) throw new ApiError(401, 'Invalid credentials', 'INVALID_CREDENTIALS');
  const tokens = await createSession(user, req);
  await prisma.$transaction([prisma.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } }), prisma.auditLog.create({ data: { actorId: user.id, action: 'AUTH_LOGIN', entityType: 'User', entityId: user.id, metadata: { role } } })]);
  const safe = { id: user.id, name: user.name, email: user.email, role: user.role, status: user.status, mustChangePassword: user.mustChangePassword };
  return { ...tokens, data: { user: safe, ...(student ? { studentProfile: student } : {}) } };
}
export async function staffLogin({ email, password }, req) { const user = await prisma.user.findUnique({ where: { email }, select: { id: true, name: true, email: true, role: true, status: true, mustChangePassword: true, passwordHash: true } }); return login(user, password, req, user?.role === 'ADMIN' || user?.role === 'LIBRARIAN' ? user.role : 'STAFF', null); }
export async function studentLogin({ identifier, password }, req) {
  const byEmail = identifier.includes('@');
  const user = byEmail ? await prisma.user.findUnique({ where: { email: identifier.toLowerCase() }, include: { studentProfile: true } }) : await prisma.user.findFirst({ where: { studentProfile: { enrollmentNumber: identifier.toUpperCase() } }, include: { studentProfile: true } });
  const profile = user?.studentProfile; const result = await login(user, password, req, 'STUDENT', profile);
  if (result.data.user.studentProfile) delete result.data.user.studentProfile;
  return result;
}
export async function refresh(rawToken) { return rotateSession(rawToken); }
export async function changePassword(user, input) {
  if (!passwordIsValid(input.newPassword)) throw new ApiError(400, 'Password must be at least 8 characters and no more than 72 UTF-8 bytes', 'VALIDATION_ERROR');
  const current = await prisma.user.findUnique({ where: { id: user.id }, select: { passwordHash: true } });
  if (!await verifyPassword(input.currentPassword, current.passwordHash)) throw new ApiError(401, 'Current password is incorrect', 'INVALID_CREDENTIALS');
  if (await verifyPassword(input.newPassword, current.passwordHash)) throw new ApiError(400, 'New password must differ from current password', 'VALIDATION_ERROR');
  const passwordHash = await hashPassword(input.newPassword);
  await prisma.$transaction([prisma.user.update({ where: { id: user.id }, data: { passwordHash, mustChangePassword: false } }), prisma.session.updateMany({ where: { userId: user.id, revokedAt: null }, data: { revokedAt: new Date() } }), prisma.auditLog.create({ data: { actorId: user.id, action: 'PASSWORD_CHANGED', entityType: 'User', entityId: user.id } })]);
}
