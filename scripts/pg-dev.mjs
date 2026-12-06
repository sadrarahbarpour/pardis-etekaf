import { PGlite } from '@electric-sql/pglite';
import { PGLiteSocketServer } from '@electric-sql/pglite-socket';
import path from 'node:path';
import os from 'node:os';
import fs from 'node:fs';

const dataDir =
  process.env.PG_DATA_DIR ||
  path.join(process.env.LOCALAPPDATA || os.tmpdir(), 'pardis-etekaf-pgdata');
fs.mkdirSync(dataDir, { recursive: true });

const port = Number(process.env.PG_DEV_PORT || 54329);
const host = '127.0.0.1';

async function main() {
  const db = new PGlite(dataDir);
  await db.waitReady;

  const server = new PGLiteSocketServer({
    db,
    port,
    host,
  });

  await server.start();
  console.log(`[pg-dev] PostgreSQL (PGlite) listening on ${host}:${port}`);
  console.log(`[pg-dev] Data directory: ${dataDir}`);

  const shutdown = async () => {
    console.log('\n[pg-dev] Shutting down...');
    await server.stop();
    await db.close();
    process.exit(0);
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

main().catch((err) => {
  console.error('[pg-dev] Failed to start:', err);
  process.exit(1);
});
