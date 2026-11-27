import { expect, it } from 'vitest';
import { serverlessDatabaseUrl } from '../../src/config/serverlessDatabaseUrl.js';

it('preserves pooled Neon connection settings and adds bounded Prisma defaults', () => {
  const url = new URL(serverlessDatabaseUrl(
    'postgresql://demo:placeholder@neon-pooler.example.invalid/demo?sslmode=require&pool_timeout=7',
  ));
  expect(url.hostname).toBe('neon-pooler.example.invalid');
  expect(Object.fromEntries(url.searchParams)).toEqual({
    sslmode: 'require',
    pool_timeout: '7',
    connection_limit: '1',
    connect_timeout: '10',
  });
});
