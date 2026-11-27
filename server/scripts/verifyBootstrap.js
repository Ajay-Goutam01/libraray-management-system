import { prisma } from '../src/config/database.js';
import { env } from '../src/config/env.js';
try {
  const email = env.ADMIN_EMAIL?.trim().toLowerCase();
  const admin = email ? await prisma.user.findUnique({ where: { email }, select: { role: true, status: true } }) : null;
  const settings = await prisma.librarySettings.count();
  console.log(JSON.stringify({ administrator: admin ? { role: admin.role, status: admin.status } : null, librarySettingsCount: settings }));
  if (!admin || admin.role !== 'ADMIN' || admin.status !== 'ACTIVE' || settings !== 1) process.exitCode = 1;
} finally { await prisma.$disconnect(); }
