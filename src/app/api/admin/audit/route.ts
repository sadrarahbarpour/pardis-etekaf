import { desc, eq } from 'drizzle-orm';
import { getDb, schema } from '@/db';
import { jsonError, jsonOk } from '@/lib/http';
import { requireAuth, requireSuperAdmin } from '@/modules/auth/guards';

export async function GET(req: Request) {
  try {
    const session = await requireAuth();
    requireSuperAdmin(session);

    const url = new URL(req.url);
    const limit = Math.min(200, Math.max(10, Number(url.searchParams.get('limit') || 80)));

    const db = getDb();
    const logs = await db
      .select({
        id: schema.auditLogs.id,
        actorRole: schema.auditLogs.actorRole,
        actorName: schema.users.fullName,
        mosqueName: schema.mosques.name,
        action: schema.auditLogs.action,
        entityType: schema.auditLogs.entityType,
        entityId: schema.auditLogs.entityId,
        beforeData: schema.auditLogs.beforeData,
        afterData: schema.auditLogs.afterData,
        ipAddress: schema.auditLogs.ipAddress,
        createdAt: schema.auditLogs.createdAt,
      })
      .from(schema.auditLogs)
      .leftJoin(schema.users, eq(schema.auditLogs.actorUserId, schema.users.id))
      .leftJoin(schema.mosques, eq(schema.auditLogs.mosqueId, schema.mosques.id))
      .orderBy(desc(schema.auditLogs.createdAt))
      .limit(limit);

    return jsonOk({ logs });
  } catch (err) {
    return jsonError(err);
  }
}
