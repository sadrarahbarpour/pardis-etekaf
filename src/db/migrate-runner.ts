import fs from 'node:fs/promises';
import path from 'node:path';
import type { Pool } from 'pg';

export async function runSqlMigrationsOnPool(pool: Pool): Promise<void> {
  const migrationsDir = path.resolve(process.cwd(), 'src', 'db', 'migrations');
  const files = (await fs.readdir(migrationsDir)).filter((f) => f.endsWith('.sql')).sort();

  await pool.query(`
    CREATE TABLE IF NOT EXISTS "_app_migrations" (
      "name" text PRIMARY KEY,
      "applied_at" timestamp with time zone DEFAULT now() NOT NULL
    );
  `);

  const appliedRes = await pool.query<{ name: string }>('SELECT "name" FROM "_app_migrations"');
  const applied = new Set(appliedRes.rows.map((r) => r.name));

  for (const file of files) {
    if (applied.has(file)) continue;
    const sqlText = await fs.readFile(path.join(migrationsDir, file), 'utf8');
    await pool.query('BEGIN');
    try {
      await pool.query(sqlText);
      await pool.query('INSERT INTO "_app_migrations" ("name") VALUES ($1)', [file]);
      await pool.query('COMMIT');
      console.log(`[migrate] Applied ${file}`);
    } catch (err) {
      await pool.query('ROLLBACK');
      throw err;
    }
  }
}
