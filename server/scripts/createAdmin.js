import { prisma } from '../src/config/database.js';
import { env } from '../src/config/env.js';
import { hashPassword, passwordIsValid } from '../src/utils/passwordUtils.js';
try {
  if (!env.ADMIN_NAME || !env.ADMIN_EMAIL || !passwordIsValid(env.ADMIN_PASSWORD)) throw new Error('Set ADMIN_NAME, ADMIN_EMAIL, and a password of 8–72 UTF-8 bytes.');
  const email = env.ADMIN_EMAIL.toLowerCase().trim();
  const existing = await prisma.user.findUnique({ where: { email }, select: { id: true } });
  if (existing) { console.log('Administrator already exists; no changes made.'); }
  else {
    await prisma.$transaction(async (tx) => {
      await tx.user.create({ data: { name: env.ADMIN_NAME.trim(), email, passwordHash: await hashPassword(env.ADMIN_PASSWORD), role: 'ADMIN', status: 'ACTIVE', mustChangePassword: false } });
      await tx.librarySettings.upsert({ where: { id: '00000000-0000-4000-8000-000000000001' }, create: { id: '00000000-0000-4000-8000-000000000001' }, update: {} });
    }); console.log('Administrator created.');
  }
} catch (error) { console.error(`Administrator creation failed: ${error.code === 'P2002' ? 'account already exists' : error.message}`); process.exitCode = 1; }
finally { await prisma.$disconnect(); }
