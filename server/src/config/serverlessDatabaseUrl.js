// Keep the Neon pooler URL and its options. Bound each warm Prisma client's pool.
export function serverlessDatabaseUrl(databaseUrl) {
  const url = new URL(databaseUrl);
  for (const [name, value] of Object.entries({
    connection_limit: '1',
    connect_timeout: '10',
    pool_timeout: '10',
  })) {
    if (!url.searchParams.has(name)) url.searchParams.set(name, value);
  }
  return url.toString();
}
