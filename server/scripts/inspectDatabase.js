import { prisma } from '../src/config/database.js';
try {
  const tables = await prisma.$queryRaw`SELECT tablename FROM pg_tables WHERE schemaname = 'public' ORDER BY tablename`;
  const migration = await prisma.$queryRaw`SELECT to_regclass('public._prisma_migrations') AS table_name`;
  let applied = [];
  if (migration[0]?.table_name) applied = await prisma.$queryRaw`SELECT migration_name, finished_at, rolled_back_at FROM "_prisma_migrations" ORDER BY started_at`;
  console.log(JSON.stringify({ tables: tables.map((row) => row.tablename), migrationTableExists: Boolean(migration[0]?.table_name), appliedMigrations: applied }));
} catch (error) {
  console.error(`Database inspection failed (${error.code || error.name}).`);
  process.exitCode = 1;
} finally { await prisma.$disconnect(); }
