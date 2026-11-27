import { prisma } from '../src/config/database.js';
import { hashPassword, passwordIsValid } from '../src/utils/passwordUtils.js';
try {
  const name = process.env.LIBRARIAN_NAME?.trim(); const email = process.env.LIBRARIAN_EMAIL?.trim().toLowerCase(); const password = process.env.LIBRARIAN_PASSWORD;
  if (!name || !email || !passwordIsValid(password)) throw new Error('Set LIBRARIAN_NAME, LIBRARIAN_EMAIL and LIBRARIAN_PASSWORD (8–72 UTF-8 bytes).');
  if (await prisma.user.findUnique({ where: { email }, select: { id: true } })) throw new Error('An account with this email already exists.');
  await prisma.user.create({ data: { name, email, passwordHash: await hashPassword(password), role: 'LIBRARIAN', status: 'ACTIVE', mustChangePassword: true } });
  console.log('Librarian created.');
} catch (error) { console.error(`Librarian creation failed: ${error.code === 'P2002' ? 'account already exists' : error.message}`); process.exitCode = 1; }
finally { await prisma.$disconnect(); }
