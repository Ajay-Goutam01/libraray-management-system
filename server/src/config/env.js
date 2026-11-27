import dotenv from 'dotenv';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import { z } from 'zod';

const configDir = dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: resolve(configDir, '../../.env') });

const emptyToUndefined = (value) => (value === '' ? undefined : value);
const optionalUrl = z.preprocess(emptyToUndefined, z.string().url().optional());

const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(5000),
  DATABASE_URL: optionalUrl,
  DIRECT_URL: optionalUrl,
  JWT_ACCESS_SECRET: z.preprocess(emptyToUndefined, z.string().min(32).optional()),
  JWT_REFRESH_SECRET: z.preprocess(emptyToUndefined, z.string().min(32).optional()),
  ACCESS_TOKEN_EXPIRY: z.string().default('15m'),
  REFRESH_TOKEN_EXPIRY: z.string().default('7d'),
  CLIENT_URL: z.string().url().default('http://localhost:5173'),
  ADMIN_NAME: z.preprocess(emptyToUndefined, z.string().min(1).optional()),
  ADMIN_EMAIL: z.preprocess(emptyToUndefined, z.string().email().optional()),
  ADMIN_PASSWORD: z.preprocess(emptyToUndefined, z.string().min(12).optional()),
  BCRYPT_ROUNDS: z.coerce.number().int().min(10).max(15).default(12),
  APP_TIMEZONE: z.string().default('Asia/Kolkata'),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default('info'),
  TEST_DATABASE_URL: optionalUrl
  , TRUST_PROXY: z.enum(['true','false']).default('false').transform(v=>v==='true')
});

const parsed = schema.safeParse(process.env);
if (!parsed.success) {
  const details = parsed.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`).join('; ');
  throw new Error(`Invalid environment configuration: ${details}`);
}
export const env = parsed.data;

export function assertDatabaseConfigured() {
  if (!env.DATABASE_URL || !env.DIRECT_URL) {
    throw new Error('DATABASE_URL and DIRECT_URL must be configured for database operations.');
  }
}

export function assertProductionConfigured() {
  if (env.NODE_ENV !== 'production') return;
  const missing = ['DATABASE_URL', 'DIRECT_URL', 'JWT_ACCESS_SECRET', 'JWT_REFRESH_SECRET'].filter(key => !env[key]);
  if (missing.length) throw new Error(`Missing production environment variables: ${missing.join(', ')}`);
  const origin = new URL(env.CLIENT_URL);
  if (origin.protocol !== 'https:' || origin.origin !== env.CLIENT_URL) {
    throw new Error('CLIENT_URL must be the exact HTTPS frontend origin without a trailing slash in production.');
  }
  if (env.JWT_ACCESS_SECRET === env.JWT_REFRESH_SECRET) {
    throw new Error('JWT_ACCESS_SECRET and JWT_REFRESH_SECRET must be distinct in production.');
  }
}
