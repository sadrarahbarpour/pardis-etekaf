import crypto from 'node:crypto';
import { and, asc, desc, eq, ilike, inArray, isNull, or, sql } from 'drizzle-orm';
import { getDb, schema } from '@/db';
import { AppError } from '@/lib/http';
import { toPersianDigits } from '@/lib/jalali';
import {
  isValidIranMobile,
  isValidIranNationalCode,
  normalizeIranMobile,
  normalizeNationalCode,
} from '@/lib/validation';
import { logAudit } from '@/modules/auth/audit';
import { assertMosqueAccess, getAuthorizedMosqueIds } from '@/modules/auth/guards';
import type { SessionContext } from '@/modules/auth/session';
import { issueCardForServant } from '@/modules/cards/service';
import { getActiveCycle } from '@/modules/cycles/service';
import { dispatchSms } from '@/modules/sms';

export const SUGGESTED_SERVANT_ROLES = [
  'انتظامات و پذیرش',
  'فرهنگی و تبلیغی',
  'تدارکات و پشتیبانی',
  'آشپزخانه و پذیرایی',
  'پزشکی و امداد',
  'فنی و صوت',
];

export async function listActiveMosquesForServants() {
  const db = getDb();
  const activeCycle = await getActiveCycle();
  const mosqueList = await db
    .select({
      id: schema.mosques.id,
      name: schema.mosques.name,
      address: schema.mosques.address,
    })
    .from(schema.mosques)
    .where(eq(schema.mosques.isActive, true))
    .orderBy(asc(schema.mosques.name));

  return { cycle: activeCycle, mosques: mosqueList };
}

export interface ServantRegistrationInput {
  firstName: string;
  lastName: string;
  nationalCode: string;
  gender: 'MALE' | 'FEMALE';
  mobile: string;
  mosqueId: string;
  roleTitle: string;
  notes?: string | null;
  photoPath?: string | null;
}

export async function createServantRegistration(input: ServantRegistrationInput) {
  const activeCycle = await getActiveCycle();
  if (!activeCycle) {
    throw new AppError('هیچ دوره فعالی برای ثبت‌نام خادمین تعریف نشده است.', 400, 'NO_ACTIVE_CYCLE');
  }

  const firstName = input.firstName.trim();
  const lastName = input.lastName.trim();
  if (firstName.length < 2 || lastName.length < 2) {
    throw new AppError('نام و نام خانوادگی باید حداقل ۲ حرف داشته باشد.');
  }

  const nationalCode = normalizeNationalCode(input.nationalCode);
  if (!isValidIranNationalCode(nationalCode)) {
    throw new AppError('کد ملی واردشده معتبر نیست.');
  }

  const mobile = normalizeIranMobile(input.mobile);
  if (!isValidIranMobile(mobile)) {
    throw new AppError('شماره همراه باید با ۰۹ شروع شود و ۱۱ رقم باشد.');
  }

  const roleTitle = input.roleTitle.trim();
  if (roleTitle.length < 2) {
    throw new AppError('عنوان مسئولیت یا بخش خدمت الزامی است.');
  }

  const db = getDb();
  const [mosque] = await db
    .select()
    .from(schema.mosques)
    .where(and(eq(schema.mosques.id, input.mosqueId), eq(schema.mosques.isActive, true)))
    .limit(1);

  if (!mosque) {
    throw new AppError('مسجد محل خدمت انتخاب‌شده معتبر یا فعال نیست.');
  }

  // جلوگیری از ثبت‌نام تکراری خادم با کد ملی در همین دوره
  const dup = await db
    .select({ id: schema.servants.id, trackingCode: schema.servants.trackingCode })
    .from(schema.servants)
    .where(
      and(
        eq(schema.servants.cycleId, activeCycle.id),
        eq(schema.servants.nationalCode, nationalCode),
        isNull(schema.servants.deletedAt),
        sql`${schema.servants.status} <> 'CANCELLED'`
      )
    )
    .limit(1);

  if (dup[0]) {
    throw new AppError(
      `این کد ملی قبلاً به عنوان خادم در ${activeCycle.title} ثبت شده است.`,
      409,
      'DUPLICATE_SERVANT_NATIONAL_CODE'
    );
  }

  const trackingCode = `KHD-${activeCycle.jalaliYear}-${crypto.randomInt(100000, 999999)}`;

  const [created] = await db
    .insert(schema.servants)
    .values({
      trackingCode,
      cycleId: activeCycle.id,
      mosqueId: mosque.id,
      firstName,
      lastName,
      nationalCode,
      gender: input.gender,
      mobile,
      photoPath: input.photoPath ?? null,
      roleTitle,
      notes: input.notes?.trim() || null,
      status: 'PENDING',
    })
    .returning();

  await dispatchSms({
    cycleId: activeCycle.id,
    mosqueId: mosque.id,
    recipientMobile: mobile,
    templateKey: 'SERVANT_SUBMITTED',
    messageBody: `سلام ${firstName} ${lastName} عزیز، درخواست خادمی شما در ${mosque.name} ثبت شد و پس از بررسی مدیر مسجد نتیجه در حساب کاربری شما نمایش داده می‌شود.`,
  });

  return {
    servant: created,
    mosqueName: mosque.name,
    cycleTitle: activeCycle.title,
  };
}

export async function listServantsForAdmin(
  session: SessionContext,
  filters: {
    cycleId?: string;
    mosqueId?: string;
    status?: 'PENDING' | 'APPROVED' | 'REJECTED' | 'CANCELLED';
    search?: string;
  }
) {
  const db = getDb();
  const allowedIds = getAuthorizedMosqueIds(session);

  const conditions = [isNull(schema.servants.deletedAt)];
  if (allowedIds !== null) {
    if (allowedIds.length === 0) return [];
    conditions.push(inArray(schema.servants.mosqueId, allowedIds));
  }
  if (filters.mosqueId) {
    assertMosqueAccess(session, filters.mosqueId);
    conditions.push(eq(schema.servants.mosqueId, filters.mosqueId));
  }
  if (filters.cycleId) {
    conditions.push(eq(schema.servants.cycleId, filters.cycleId));
  }
  if (filters.status) {
    conditions.push(eq(schema.servants.status, filters.status));
  }
  if (filters.search && filters.search.trim()) {
    const q = `%${filters.search.trim()}%`;
    conditions.push(
      or(
        ilike(schema.servants.firstName, q),
        ilike(schema.servants.lastName, q),
        ilike(schema.servants.nationalCode, q),
        ilike(schema.servants.mobile, q),
        ilike(schema.servants.roleTitle, q),
        ilike(schema.servants.trackingCode, q)
      )!
    );
  }

  return db
    .select({
      id: schema.servants.id,
      trackingCode: schema.servants.trackingCode,
      cycleId: schema.servants.cycleId,
      mosqueId: schema.servants.mosqueId,
      mosqueName: schema.mosques.name,
      firstName: schema.servants.firstName,
      lastName: schema.servants.lastName,
      nationalCode: schema.servants.nationalCode,
      gender: schema.servants.gender,
      mobile: schema.servants.mobile,
      photoPath: schema.servants.photoPath,
      roleTitle: schema.servants.roleTitle,
      notes: schema.servants.notes,
      status: schema.servants.status,
      statusReason: schema.servants.statusReason,
      createdAt: schema.servants.createdAt,
      cardVerifyToken: schema.issuedCards.verifyToken,
      cardNumber: schema.issuedCards.cardNumber,
      cardStatus: schema.issuedCards.status,
    })
    .from(schema.servants)
    .leftJoin(schema.mosques, eq(schema.servants.mosqueId, schema.mosques.id))
    .leftJoin(
      schema.issuedCards,
      and(
        eq(schema.issuedCards.servantId, schema.servants.id),
        eq(schema.issuedCards.status, 'ACTIVE')
      )
    )
    .where(and(...conditions))
    .orderBy(desc(schema.servants.createdAt));
}

export async function approveServant(servantId: string, session: SessionContext, baseUrl: string) {
  const db = getDb();
  const res = await db.transaction(async (tx) => {
    const [srv] = await tx
      .select()
      .from(schema.servants)
      .where(and(eq(schema.servants.id, servantId), isNull(schema.servants.deletedAt)))
      .limit(1);

    if (!srv) throw new AppError('پرونده خادم یافت نشد.', 404, 'NOT_FOUND');
    if (!srv.mosqueId) {
      if (session.role !== 'SUPER_ADMIN') {
        throw new AppError('شما مجوز تأیید خادم سراسری را ندارید.', 403, 'FORBIDDEN_MOSQUE_ACCESS');
      }
    } else {
      assertMosqueAccess(session, srv.mosqueId);
    }

    if (srv.status === 'CANCELLED') {
      throw new AppError('پرونده لغوشده قابل تأیید نیست.');
    }

    const [cycle] = await tx
      .select()
      .from(schema.cycles)
      .where(eq(schema.cycles.id, srv.cycleId))
      .limit(1);

    const mosqueName = srv.mosqueId
      ? (
          await tx
            .select({ name: schema.mosques.name })
            .from(schema.mosques)
            .where(eq(schema.mosques.id, srv.mosqueId))
            .limit(1)
        )[0]?.name || 'مسجد'
      : 'ستاد شهرستان پردیس';

    const [updated] = await tx
      .update(schema.servants)
      .set({
        status: 'APPROVED',
        statusReason: null,
        reviewedBy: session.userId,
        reviewedAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(schema.servants.id, srv.id))
      .returning();

    const targetMosqueId = srv.mosqueId;
    if (!targetMosqueId) {
      throw new AppError('برای صدور کارت خادم باید مسجد مشخص شده باشد.');
    }

    const card = await issueCardForServant(tx, {
      servantId: srv.id,
      cycleId: srv.cycleId,
      mosqueId: targetMosqueId,
      jalaliYear: cycle.jalaliYear,
      issuedByUserId: session.userId,
    });

    return { servant: updated, card, mosqueName, cycleTitle: cycle.title };
  });

  await logAudit({
    session,
    mosqueId: res.servant.mosqueId,
    action: 'SERVANT_APPROVED',
    entityType: 'servant',
    entityId: res.servant.id,
    afterData: { status: 'APPROVED', cardNumber: res.card.cardNumber },
  });

  const cardUrl = `${baseUrl.replace(/\/+$/, '')}/card/${res.card.verifyToken}`;
  await dispatchSms({
    cycleId: res.servant.cycleId,
    mosqueId: res.servant.mosqueId,
    recipientMobile: res.servant.mobile,
    templateKey: 'SERVANT_APPROVED_WITH_CARD',
    messageBody: `خادم گرامی ${res.servant.firstName} ${res.servant.lastName}، درخواست خدمت شما در ${res.mosqueName} (${res.cycleTitle}) تأیید شد. لینک کارت شناسایی خادم: ${cardUrl}`,
  });

  return res;
}

export async function rejectServant(
  servantId: string,
  reason: string | null,
  session: SessionContext
) {
  const db = getDb();
  const [srv] = await db
    .select()
    .from(schema.servants)
    .where(and(eq(schema.servants.id, servantId), isNull(schema.servants.deletedAt)))
    .limit(1);

  if (!srv) throw new AppError('پرونده خادم یافت نشد.', 404, 'NOT_FOUND');
  if (srv.mosqueId) assertMosqueAccess(session, srv.mosqueId);

  const [updated] = await db.transaction(async (tx) => {
    const [u] = await tx
      .update(schema.servants)
      .set({
        status: 'REJECTED',
        statusReason: reason?.trim() || null,
        reviewedBy: session.userId,
        reviewedAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(schema.servants.id, srv.id))
      .returning();

    await tx
      .update(schema.issuedCards)
      .set({ status: 'REVOKED', revokedAt: new Date() })
      .where(
        and(eq(schema.issuedCards.servantId, srv.id), eq(schema.issuedCards.status, 'ACTIVE'))
      );
    return [u];
  });

  await logAudit({
    session,
    mosqueId: srv.mosqueId,
    action: 'SERVANT_REJECTED',
    entityType: 'servant',
    entityId: srv.id,
    afterData: { status: 'REJECTED', reason: updated.statusReason },
  });

  return updated;
}

export async function updateServantByAdmin(
  servantId: string,
  input: {
    firstName?: string;
    lastName?: string;
    mobile?: string;
    roleTitle?: string;
    notes?: string | null;
  },
  session: SessionContext
) {
  const db = getDb();
  const [srv] = await db
    .select()
    .from(schema.servants)
    .where(and(eq(schema.servants.id, servantId), isNull(schema.servants.deletedAt)))
    .limit(1);

  if (!srv) throw new AppError('پرونده خادم یافت نشد.', 404, 'NOT_FOUND');
  if (srv.mosqueId) assertMosqueAccess(session, srv.mosqueId);

  let nextMobile = srv.mobile;
  if (input.mobile !== undefined) {
    nextMobile = normalizeIranMobile(input.mobile);
    if (!isValidIranMobile(nextMobile)) {
      throw new AppError('شماره همراه معتبر نیست.');
    }
  }

  const [updated] = await db
    .update(schema.servants)
    .set({
      ...(input.firstName !== undefined ? { firstName: input.firstName.trim() } : {}),
      ...(input.lastName !== undefined ? { lastName: input.lastName.trim() } : {}),
      mobile: nextMobile,
      ...(input.roleTitle !== undefined ? { roleTitle: input.roleTitle.trim() } : {}),
      ...(input.notes !== undefined ? { notes: input.notes?.trim() || null } : {}),
      updatedAt: new Date(),
    })
    .where(eq(schema.servants.id, srv.id))
    .returning();

  await logAudit({
    session,
    mosqueId: srv.mosqueId,
    action: 'SERVANT_UPDATED',
    entityType: 'servant',
    entityId: srv.id,
    afterData: { roleTitle: updated.roleTitle, mobile: updated.mobile },
  });

  return updated;
}

export async function softDeleteServant(servantId: string, session: SessionContext) {
  const db = getDb();
  const [srv] = await db
    .select()
    .from(schema.servants)
    .where(and(eq(schema.servants.id, servantId), isNull(schema.servants.deletedAt)))
    .limit(1);

  if (!srv) throw new AppError('پرونده خادم یافت نشد.', 404, 'NOT_FOUND');
  if (srv.mosqueId) assertMosqueAccess(session, srv.mosqueId);

  const [deleted] = await db.transaction(async (tx) => {
    const [u] = await tx
      .update(schema.servants)
      .set({
        deletedAt: new Date(),
        deletedBy: session.userId,
        status: 'CANCELLED',
        updatedAt: new Date(),
      })
      .where(eq(schema.servants.id, srv.id))
      .returning();

    await tx
      .update(schema.issuedCards)
      .set({ status: 'REVOKED', revokedAt: new Date() })
      .where(eq(schema.issuedCards.servantId, srv.id));
    return [u];
  });

  await logAudit({
    session,
    mosqueId: srv.mosqueId,
    action: 'SERVANT_SOFT_DELETED',
    entityType: 'servant',
    entityId: srv.id,
  });

  return deleted;
}
