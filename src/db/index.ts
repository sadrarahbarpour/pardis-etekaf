import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import * as schema from './schema';

export type AppDatabase = NodePgDatabase<typeof schema>;

const globalForDb = globalThis as unknown as {
  __pgPool?: Pool;
  __db?: AppDatabase;
  __testDb?: AppDatabase;
};

function createPool(): Pool {
  const connectionString =
    process.env.DATABASE_URL ?? 'postgresql://postgres:postgres@127.0.0.1:54329/postgres';
  const maxConnections = Number(
    process.env.PG_POOL_MAX ??
      (connectionString.includes(':54329') ? 1 : process.env.NETLIFY === 'true' ? 5 : 15)
  );
  const needsSsl =
    process.env.PG_SSL === 'true' ||
    connectionString.includes('sslmode=require') ||
    connectionString.includes('.render.com') ||
    connectionString.includes('supabase.co') ||
    connectionString.includes('supabase.com');
  return new Pool({
    connectionString,
    max: maxConnections,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 10000,
    ...(needsSsl ? { ssl: { rejectUnauthorized: false } } : {}),
  });
}

export function getDb(): AppDatabase {
  if (globalForDb.__testDb) {
    return globalForDb.__testDb;
  }
  if (!globalForDb.__pgPool) {
    globalForDb.__pgPool = createPool();
  }
  if (!globalForDb.__db) {
    globalForDb.__db = drizzle(globalForDb.__pgPool, { schema });
  }
  return globalForDb.__db;
}

export function setTestDb(dbInstance: AppDatabase | undefined): void {
  globalForDb.__testDb = dbInstance;
}

export async function closeDb(): Promise<void> {
  if (globalForDb.__pgPool) {
    await globalForDb.__pgPool.end();
    globalForDb.__pgPool = undefined;
    globalForDb.__db = undefined;
  }
}

export { schema };
