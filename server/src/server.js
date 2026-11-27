import http from 'node:http';
import app from './app.js';
import { env } from './config/env.js';
import { logger } from './config/logger.js';
import { prisma } from './config/database.js';
const server = http.createServer({
  headersTimeout: 15_000,
  requestTimeout: 30_000,
  keepAliveTimeout: 5_000,
}, app);
server.listen(env.PORT, '0.0.0.0', () => logger.info({ port: env.PORT }, 'Server listening'));
let closing = false;
function shutdown(signal) {
  if (closing) return;
  closing = true;
  logger.info({ signal }, 'Shutting down');
  setTimeout(() => process.exit(1), 10_000).unref();
  server.close(async (error) => {
    try {
      await prisma.$disconnect();
      process.exit(error ? 1 : 0);
    } catch {
      logger.error('Database client shutdown failed');
      process.exit(1);
    }
  });
}
process.on('SIGTERM', () => shutdown('SIGTERM')); process.on('SIGINT', () => shutdown('SIGINT'));
