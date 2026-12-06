import { getDb, schema } from '@/db';
import type { SessionContext } from './session';

export interface AuditInput {
  session?: SessionContext | null;
  actorUserId?: string | null;
  actorRole?: string;
  mosqueId?: string | null;
  action: string;
  entityType: string;
  entityId: string;
  beforeData?: Record<string, unknown> | null;
  afterData?: Record<string, unknown> | null;
  ipAddress?: string | null;
  userAgent?: string | null;
}

const SENSITIVE_KEYS = new Set(['password', 'passwordHash', 'tokenHash', 'rawToken']);

function sanitizeRecord(
  data: Record<string, unknown> | null | undefined
): Record<string, unknown> | null {
  if (!data) return null;
  const clean: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(data)) {
    if (SENSITIVE_KEYS.has(key)) continue;
    clean[key] = value;
  }
  return clean;
}

export async function logAudit(input: AuditInput): Promise<void> {
  const db = getDb();
  await db.insert(schema.auditLogs).values({
    actorUserId: input.session?.userId ?? input.actorUserId ?? null,
    actorRole: input.session?.role ?? input.actorRole ?? 'SYSTEM',
    mosqueId: input.mosqueId ?? null,
    action: input.action,
    entityType: input.entityType,
    entityId: input.entityId,
    beforeData: sanitizeRecord(input.beforeData),
    afterData: sanitizeRecord(input.afterData),
    ipAddress: input.ipAddress ?? null,
    userAgent: input.userAgent ?? null,
  });
}
