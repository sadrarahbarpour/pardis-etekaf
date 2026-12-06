import { Pool } from 'pg';
import { runSqlMigrationsOnPool } from '../src/db/migrate-runner';

async function main() {
  const connectionString =
    process.env.DATABASE_URL ?? 'postgresql://postgres:postgres@127.0.0.1:54329/postgres';
  const needsSsl =
    process.env.PG_SSL === 'true' ||
    connectionString.includes('sslmode=require') ||
    connectionString.includes('.render.com') ||
    connectionString.includes('supabase.co') ||
    connectionString.includes('supabase.com');
  const pool = new Pool({
    connectionString,
    ...(needsSsl ? { ssl: { rejectUnauthorized: false } } : {}),
  });
  try {
    await runSqlMigrationsOnPool(pool);
    console.log('[migrate] Done.');
  } finally {
    await pool.end();
  }
}

main().catch((err) => {
  console.error('[migrate] Error:', err);
  process.exit(1);
});
