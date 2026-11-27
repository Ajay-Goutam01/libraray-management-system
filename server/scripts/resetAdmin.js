import { createInterface } from 'node:readline/promises';
import { stdin, stdout } from 'node:process';
import { prisma } from '../src/config/database.js';
import { env } from '../src/config/env.js';
import { hashPassword, passwordIsValid } from '../src/utils/passwordUtils.js';
const rl = createInterface({ input: stdin, output: stdout });
try {
  if (!env.ADMIN_EMAIL || !passwordIsValid(env.ADMIN_PASSWORD)) throw new Error('Set ADMIN_EMAIL and a valid ADMIN_PASSWORD in server/.env.');
  if ((await rl.question('Type RESET ADMIN to confirm password reset: ')) !== 'RESET ADMIN') throw new Error('Confirmation did not match; no changes made.');
  const email = env.ADMIN_EMAIL.toLowerCase().trim(); const user = await prisma.user.findUnique({ where: { email }, select: { id: true, role: true } });
  if (!user || user.role !== 'ADMIN') throw new Error('Administrator account not found.');
  const passwordHash = await hashPassword(env.ADMIN_PASSWORD);
  await prisma.$transaction([prisma.user.update({ where: { id: user.id }, data: { passwordHash, mustChangePassword: true } }), prisma.session.updateMany({ where: { userId: user.id, revokedAt: null }, data: { revokedAt: new Date() } }), prisma.auditLog.create({ data: { actorId: user.id, action: 'ADMIN_PASSWORD_RESET', entityType: 'User', entityId: user.id } })]);
  console.log('Administrator password reset; all sessions revoked.');
} catch (error) { console.error(`Administrator reset failed: ${error.message}`); process.exitCode = 1; }
finally { rl.close(); await prisma.$disconnect(); }
