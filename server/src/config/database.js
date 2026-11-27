import { PrismaClient } from '@prisma/client';
import { env } from './env.js';
import { serverlessDatabaseUrl } from './serverlessDatabaseUrl.js';

const globalForPrisma = globalThis;
export const prisma = globalForPrisma.prisma ?? new PrismaClient({
  log: env.NODE_ENV === 'development' ? [{ emit: 'event', level: 'error' }] : [],
  ...(process.env.VERCEL === '1' && env.DATABASE_URL
    ? { datasourceUrl: serverlessDatabaseUrl(env.DATABASE_URL) }
    : {}),
});
if (env.NODE_ENV !== 'production') globalForPrisma.prisma = prisma;
