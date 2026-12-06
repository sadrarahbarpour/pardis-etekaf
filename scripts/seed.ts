import { closeDb } from '../src/db';
import { seedInitialData } from '../src/db/seed-data';

async function main() {
  await seedInitialData();
  console.log('[seed] Initial seed completed successfully.');
  await closeDb();
}

main().catch(async (err) => {
  console.error('[seed] Error:', err);
  await closeDb();
  process.exit(1);
});
