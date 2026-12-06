import { sql } from 'drizzle-orm';
import { getDb } from '@/db';
import { jsonError, jsonOk } from '@/lib/http';

export async function GET() {
  try {
    const db = getDb();
    await db.execute(sql`SELECT 1`);
    return jsonOk({ status: 'healthy', database: 'connected' });
  } catch (err) {
    return jsonError(err);
  }
}
