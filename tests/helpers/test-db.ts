import fs from 'node:fs/promises';
import path from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import { drizzle } from 'drizzle-orm/pglite';
import * as schema from '@/db/schema';
import { setTestDb, type AppDatabase } from '@/db';
import { seedInitialData } from '@/db/seed-data';

export async function createTestDatabase() {
  const pglite = new PGlite();
  await pglite.waitReady;

  const migrationsDir = path.resolve(process.cwd(), 'src', 'db', 'migrations');
  const files = (await fs.readdir(migrationsDir)).filter((f) => f.endsWith('.sql')).sort();
  for (const file of files) {
    const migrationSql = await fs.readFile(path.join(migrationsDir, file), 'utf8');
    await pglite.exec(migrationSql);
  }

  const db = drizzle(pglite, { schema }) as unknown as AppDatabase;
  setTestDb(db);
  await seedInitialData();

  return {
    pglite,
    db,
    async cleanup() {
      setTestDb(undefined);
      await pglite.close();
    },
  };
}
