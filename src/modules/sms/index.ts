import { and, desc, eq, inArray, isNull } from 'drizzle-orm';
import { getDb, schema } from '@/db';
import { AppError } from '@/lib/http';
import { isValidIranMobile, normalizeIranMobile } from '@/lib/validation';
import { logAudit } from '@/modules/auth/audit';
import { assertMosqueAccess, getAuthorizedMosqueIds } from '@/modules/auth/guards';
import type { SessionContext } from '@/modules/auth/session';
import { getSmsProvider, type SmsSendPayload } from './providers';

export { getSmsProvider, type SmsSendPayload };

export function renderSmsTemplate(template: string, vars: Record<string, string>): string {
  let output = template;
  for (const [k, v] of Object.entries(vars)) {
    output = output.replaceAll(`{${k}}`, v);
  }
  return output;
}

export async function dispatchSms(payload: SmsSendPayload) {
  const db = getDb();
  const provider = getSmsProvider();
  const normalizedMobile = normalizeIranMobile(payload.recipientMobile);

  const [logRow] = await db
    .insert(schema.smsLogs)
    .values({
      cycleId: payload.cycleId ?? null,
      mosqueId: payload.mosqueId ?? null,
      recipientMobile: normalizedMobile,
      templateKey: payload.templateKey,
      messageBody: payload.messageBody,
      providerName: provider.name,
      status: 'QUEUED',
    })
    .returning();

  try {
    const result = await provider.send({ ...payload, recipientMobile: normalizedMobile });
    if (result.success) {
      const [updated] = await db
        .update(schema.smsLogs)
        .set({
          status: 'SENT',
          providerMessageId: result.providerMessageId ?? null,
          sentAt: new Date(),
        })
        .where(eq(schema.smsLogs.id, logRow.id))
        .returning();
      return updated;
    }

    const [failed] = await db
      .update(schema.smsLogs)
      .set({
        status: 'FAILED',
        errorMessage: result.error ?? 'خطای نامشخص سرویس پیامک',
      })
      .where(eq(schema.smsLogs.id, logRow.id))
      .returning();
    return failed;
  } catch (err) {
    const [failed] = await db
      .update(schema.smsLogs)
      .set({
        status: 'FAILED',
        errorMessage: err instanceof Error ? err.message : 'خطا در ارسال پیامک',
      })
      .where(eq(schema.smsLogs.id, logRow.id))
      .returning();
    return failed;
  }
}

export async function listSmsTemplates() {
  const db = getDb();
  return db.select().from(schema.smsTemplates);
}

export async function updateSmsTemplate(
  key: string,
  input: { bodyTemplate: string; isActive?: boolean },
  session: SessionContext
) {
  const db = getDb();
  const [updated] = await db
    .update(schema.smsTemplates)
    .set({
      bodyTemplate: input.bodyTemplate.trim(),
      ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
      updatedBy: session.userId,
      updatedAt: new Date(),
    })
    .where(eq(schema.smsTemplates.key, key))
    .returning();
  if (!updated) throw new AppError('قالب پیامک یافت نشد.', 404, 'NOT_FOUND');

  await logAudit({
    session,
    action: 'SMS_TEMPLATE_UPDATED',
    entityType: 'sms_template',
    entityId: key,
    afterData: { isActive: updated.isActive },
  });
  return updated;
}

export async function listSmsLogsForAdmin(session: SessionContext, cycleId?: string) {
  const db = getDb();
  const allowedIds = getAuthorizedMosqueIds(session);

  const conditions = [];
  if (cycleId) conditions.push(eq(schema.smsLogs.cycleId, cycleId));
  if (allowedIds !== null) {
    if (allowedIds.length === 0) return [];
    conditions.push(inArray(schema.smsLogs.mosqueId, allowedIds));
  }

  return db
    .select({
      id: schema.smsLogs.id,
      recipientMobile: schema.smsLogs.recipientMobile,
      templateKey: schema.smsLogs.templateKey,
      messageBody: schema.smsLogs.messageBody,
      providerName: schema.smsLogs.providerName,
      status: schema.smsLogs.status,
      errorMessage: schema.smsLogs.errorMessage,
      sentAt: schema.smsLogs.sentAt,
      createdAt: schema.smsLogs.createdAt,
      mosqueName: schema.mosques.name,
    })
    .from(schema.smsLogs)
    .leftJoin(schema.mosques, eq(schema.smsLogs.mosqueId, schema.mosques.id))
    .where(conditions.length > 0 ? and(...conditions) : undefined)
    .orderBy(desc(schema.smsLogs.createdAt))
    .limit(120);
}

export async function sendBulkSmsAnnouncement(
  session: SessionContext,
  input: {
    cycleId: string;
    mosqueId?: string | null;
    audience: 'APPROVED_MOTAKAF' | 'ALL_MOTAKAF' | 'APPROVED_SERVANTS';
    messageBody: string;
  }
) {
  const db = getDb();
  const body = input.messageBody.trim();
  if (body.length < 5) {
    throw new AppError('متن پیامک نمی‌تواند کمتر از ۵ کاراکتر باشد.');
  }

  const allowedIds = getAuthorizedMosqueIds(session);
  let targetMosqueIds: string[] | null = allowedIds;

  if (input.mosqueId) {
    assertMosqueAccess(session, input.mosqueId);
    targetMosqueIds = [input.mosqueId];
  } else if (allowedIds !== null && allowedIds.length === 0) {
    throw new AppError('هیچ مسجدی به حساب شما منتسب نشده است.', 403, 'FORBIDDEN');
  }

  const recipients: Array<{ mobile: string; mosqueId: string | null }> = [];

  if (input.audience === 'APPROVED_SERVANTS') {
    const conds = [
      eq(schema.servants.cycleId, input.cycleId),
      eq(schema.servants.status, 'APPROVED'),
      isNull(schema.servants.deletedAt),
    ];
    if (targetMosqueIds !== null) {
      conds.push(inArray(schema.servants.mosqueId, targetMosqueIds));
    }
    const rows = await db
      .select({ mobile: schema.servants.mobile, mosqueId: schema.servants.mosqueId })
      .from(schema.servants)
      .where(and(...conds));
    recipients.push(...rows);
  } else {
    const conds = [
      eq(schema.registrations.cycleId, input.cycleId),
      isNull(schema.registrations.deletedAt),
    ];
    if (input.audience === 'APPROVED_MOTAKAF') {
      conds.push(eq(schema.registrations.status, 'APPROVED'));
    } else {
      conds.push(inArray(schema.registrations.status, ['APPROVED', 'PENDING']));
    }
    if (targetMosqueIds !== null) {
      conds.push(inArray(schema.registrations.mosqueId, targetMosqueIds));
    }
    const rows = await db
      .select({ mobile: schema.registrations.mobile, mosqueId: schema.registrations.mosqueId })
      .from(schema.registrations)
      .where(and(...conds));
    recipients.push(...rows);
  }

  const uniqueMap = new Map<string, string | null>();
  for (const r of recipients) {
    if (isValidIranMobile(r.mobile)) {
      uniqueMap.set(normalizeIranMobile(r.mobile), r.mosqueId);
    }
  }

  let sentCount = 0;
  for (const [mobile, mosqueId] of uniqueMap.entries()) {
    const log = await dispatchSms({
      cycleId: input.cycleId,
      mosqueId,
      recipientMobile: mobile,
      templateKey: 'GENERAL_ANNOUNCEMENT',
      messageBody: body,
    });
    if (log.status === 'SENT') sentCount += 1;
  }

  await logAudit({
    session,
    mosqueId: input.mosqueId ?? null,
    action: 'SMS_BULK_SENT',
    entityType: 'sms_logs',
    entityId: input.cycleId,
    afterData: { audience: input.audience, totalRecipients: uniqueMap.size, sentCount },
  });

  return { totalRecipients: uniqueMap.size, sentCount };
}

export async function retrySmsLog(logId: string, session: SessionContext) {
  const db = getDb();
  const [row] = await db
    .select()
    .from(schema.smsLogs)
    .where(eq(schema.smsLogs.id, logId))
    .limit(1);

  if (!row) throw new AppError('رکورد پیامک یافت نشد.', 404, 'NOT_FOUND');
  if (row.mosqueId) assertMosqueAccess(session, row.mosqueId);

  return dispatchSms({
    cycleId: row.cycleId,
    mosqueId: row.mosqueId,
    recipientMobile: row.recipientMobile,
    templateKey: row.templateKey,
    messageBody: row.messageBody,
  });
}
