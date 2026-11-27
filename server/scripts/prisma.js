import { spawnSync } from 'node:child_process';
import { resolve } from 'node:path';

const command = process.argv[2];
if (!['generate', 'validate', 'format'].includes(command)) {
  throw new Error('Usage: node scripts/prisma.js <generate|validate|format>');
}
// Prisma validates datasource URLs even for commands that never connect. These
// intentionally unreachable placeholders keep offline schema tooling usable.
const safeUrl = 'postgresql://offline:offline@127.0.0.1:5432/offline';
const environment = { ...process.env, DATABASE_URL: process.env.DATABASE_URL || safeUrl, DIRECT_URL: process.env.DIRECT_URL || safeUrl };
const prismaCli = resolve('node_modules/prisma/build/index.js');
const result = spawnSync(process.execPath, [prismaCli, command], { stdio: 'inherit', env: environment });
process.exit(result.status ?? 1);
