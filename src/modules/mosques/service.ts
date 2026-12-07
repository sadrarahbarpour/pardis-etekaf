import { and, asc, eq, inArray, isNull, ne, sql } from 'drizzle-orm';
import { getDb, schema } from '@/db';
import { AppError } from '@/lib/http';
import type { SessionContext } from '@/modules/auth/session';
import { assertMosqueAccess, getAuthorizedMosqueIds } from '@/modules/auth/guards';
import type { CapacityMode } from '@/modules/settings/service';

export async function listMosques(session?: SessionContext) {
  const db = getDb();
  const allowedIds = session ? getAuthorizedMosqueIds(session) : null;

  const mosqueRows =
    allowedIds === null
      ? await db.select().from(schema.mosques).orderBy(asc(schema.mosques.name))
      : allowedIds.length === 0
        ? []
        : await db
            .select()
            .from(schema.mosques)
            .where(inArray(schema.mosques.id, allowedIds))
            .orderBy(asc(schema.mosques.name));

  // تعداد مدیران فعال هر مسجد
  const admins = await db
    .select({
      mosqueId: schema.mosqueAdmins.mosqueId,
      userId: schema.users.id,
      fullName: schema.users.fullName,
      username: schema.users.username,
    })
    .from(schema.mosqueAdmins)
    .innerJoin(schema.users, eq(schema.mosqueAdmins.userId, schema.users.id))
    .where(and(eq(schema.mosqueAdmins.isActive, true), eq(schema.users.isActive, true)));

  const adminMap = new Map<string, Array<{ userId: string; fullName: string; username: string }>>();
  for (const a of admins) {
    const arr = adminMap.get(a.mosqueId) ?? [];
    arr.push({ userId: a.userId, fullName: a.fullName, username: a.username });
    adminMap.set(a.mosqueId, arr);
  }

  return mosqueRows.map((m) => ({
    ...m,
    admins: adminMap.get(m.id) ?? [],
  }));
}

export async function createMosque(input: {
  name: string;
  address: string;
  phone?: string | null;
  isActive?: boolean;
}) {
  const db = getDb();
  const [created] = await db
    .insert(schema.mosques)
    .values({
      name: input.name.trim(),
      address: input.address.trim(),
      phone: input.phone?.trim() || null,
      isActive: input.isActive ?? true,
    })
    .returning();
  return created;
}

export async function updateMosque(
  id: string,
  input: { name?: string; address?: string; phone?: string | null; isActive?: boolean }
) {
  const db = getDb();
  const [updated] = await db
    .update(schema.mosques)
    .set({
      ...(input.name !== undefined ? { name: input.name.trim() } : {}),
      ...(input.address !== undefined ? { address: input.address.trim() } : {}),
      ...(input.phone !== undefined ? { phone: input.phone?.trim() || null } : {}),
      ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
      updatedAt: new Date(),
    })
    .where(eq(schema.mosques.id, id))
    .returning();

  if (!updated) throw new AppError('مسجد مورد نظر یافت نشد.', 404, 'NOT_FOUND');
  return updated;
}

export async function deleteMosque(id: string) {
  const db = getDb();
  const [existing] = await db
    .select()
    .from(schema.mosques)
    .where(eq(schema.mosques.id, id))
    .limit(1);

  if (!existing) {
    throw new AppError('مسجد مورد نظر یافت نشد.', 404, 'NOT_FOUND');
  }

  const [regRef] = await db
    .select({ id: schema.registrations.id })
    .from(schema.registrations)
    .where(and(eq(schema.registrations.mosqueId, id), isNull(schema.registrations.deletedAt)))
    .limit(1);

  if (regRef) {
    throw new AppError(
      'این مسجد دارای پرونده ثبت‌نام معتکف است و قابل حذف نیست. می‌توانید آن را غیرفعال کنید.',
      409,
      'MOSQUE_HAS_REGISTRATIONS'
    );
  }

  const [srvRef] = await db
    .select({ id: schema.servants.id })
    .from(schema.servants)
    .where(and(eq(schema.servants.mosqueId, id), isNull(schema.servants.deletedAt)))
    .limit(1);

  if (srvRef) {
    throw new AppError(
      'این مسجد دارای درخواست خادم ثبت‌شده است و قابل حذف نیست. می‌توانید آن را غیرفعال کنید.',
      409,
      'MOSQUE_HAS_SERVANTS'
    );
  }

  await db.transaction(async (tx) => {
    await tx.delete(schema.registrations).where(eq(schema.registrations.mosqueId, id));
    await tx.delete(schema.servants).where(eq(schema.servants.mosqueId, id));
    await tx.delete(schema.cardTemplates).where(eq(schema.cardTemplates.mosqueId, id));
    await tx.delete(schema.mosqueAdmins).where(eq(schema.mosqueAdmins.mosqueId, id));
    await tx.delete(schema.cycleMosques).where(eq(schema.cycleMosques.mosqueId, id));
    await tx.delete(schema.mosques).where(eq(schema.mosques.id, id));
  });

  return existing;
}

export async function listCycleMosquesWithStats(
  cycleId: string,
  capacityMode: CapacityMode,
  session?: SessionContext
) {
  const db = getDb();
  const allowedIds = session ? getAuthorizedMosqueIds(session) : null;

  const baseConditions = [eq(schema.cycleMosques.cycleId, cycleId)];
  if (allowedIds !== null) {
    if (allowedIds.length === 0) return [];
    baseConditions.push(inArray(schema.cycleMosques.mosqueId, allowedIds));
  }

  const rows = await db
    .select({
      id: schema.cycleMosques.id,
      cycleId: schema.cycleMosques.cycleId,
      mosqueId: schema.cycleMosques.mosqueId,
      mosqueName: schema.mosques.name,
      mosqueAddress: schema.mosques.address,
      mosquePhone: schema.mosques.phone,
      mosqueIsActive: schema.mosques.isActive,
      programType: schema.cycleMosques.programType,
      titleSuffix: schema.cycleMosques.titleSuffix,
      acceptedGender: schema.cycleMosques.acceptedGender,
      minAge: schema.cycleMosques.minAge,
      maxAge: schema.cycleMosques.maxAge,
      capacity: schema.cycleMosques.capacity,
      feeToman: schema.cycleMosques.feeToman,
      description: schema.cycleMosques.description,
      isActive: schema.cycleMosques.isActive,
    })
    .from(schema.cycleMosques)
    .innerJoin(schema.mosques, eq(schema.cycleMosques.mosqueId, schema.mosques.id))
    .where(and(...baseConditions))
    .orderBy(asc(schema.mosques.name));

  // شمارش وضعیت‌ها به تفکیک برنامه مسجد
  const countRows = await db
    .select({
      cycleMosqueId: schema.registrations.cycleMosqueId,
      status: schema.registrations.status,
      cnt: sql<number>`count(*)::int`,
    })
    .from(schema.registrations)
    .where(
      and(eq(schema.registrations.cycleId, cycleId), isNull(schema.registrations.deletedAt))
    )
    .groupBy(schema.registrations.cycleMosqueId, schema.registrations.status);

  const statsMap = new Map<
    string,
    { pending: number; approved: number; rejected: number; cancelled: number }
  >();
  for (const r of countRows) {
    const current = statsMap.get(r.cycleMosqueId) ?? {
      pending: 0,
      approved: 0,
      rejected: 0,
      cancelled: 0,
    };
    if (r.status === 'PENDING') current.pending = r.cnt;
    if (r.status === 'APPROVED') current.approved = r.cnt;
    if (r.status === 'REJECTED') current.rejected = r.cnt;
    if (r.status === 'CANCELLED') current.cancelled = r.cnt;
    statsMap.set(r.cycleMosqueId, current);
  }

  return rows.map((row) => {
    const st = statsMap.get(row.id) ?? { pending: 0, approved: 0, rejected: 0, cancelled: 0 };
    const occupiedCount =
      capacityMode === 'APPROVED_ONLY' ? st.approved : st.approved + st.pending;
    const remainingCapacity = Math.max(0, row.capacity - occupiedCount);
    return {
      ...row,
      pendingCount: st.pending,
      approvedCount: st.approved,
      rejectedCount: st.rejected,
      cancelledCount: st.cancelled,
      occupiedCount,
      remainingCapacity,
    };
  });
}

export interface CycleMosqueInput {
  cycleId: string;
  mosqueId: string;
  programType:
    | 'PUBLIC_MEN'
    | 'PUBLIC_WOMEN'
    | 'MOTHER_CHILD'
    | 'FATHER_CHILD'
    | 'STUDENT_BOYS'
    | 'STUDENT_GIRLS';
  titleSuffix?: string | null;
  acceptedGender: 'MALE' | 'FEMALE' | 'BOTH';
  minAge: number;
  maxAge: number;
  capacity: number;
  feeToman: number;
  description?: string | null;
  isActive?: boolean;
}

export async function createCycleMosque(input: CycleMosqueInput) {
  const db = getDb();
  if (input.minAge < 1 || input.maxAge < input.minAge) {
    throw new AppError('محدوده سنی واردشده معتبر نیست.');
  }
  if (input.capacity < 1) {
    throw new AppError('ظرفیت مسجد باید حداقل ۱ نفر باشد.');
  }
  if (input.feeToman < 0) {
    throw new AppError('هزینه ثبت‌نام نمی‌تواند منفی باشد.');
  }

  const [created] = await db
    .insert(schema.cycleMosques)
    .values({
      cycleId: input.cycleId,
      mosqueId: input.mosqueId,
      programType: input.programType,
      titleSuffix: input.titleSuffix?.trim() || null,
      acceptedGender: input.acceptedGender,
      minAge: input.minAge,
      maxAge: input.maxAge,
      capacity: input.capacity,
      feeToman: input.feeToman,
      description: input.description?.trim() || null,
      isActive: input.isActive ?? true,
    })
    .returning();
  return created;
}

export async function updateCycleMosque(
  id: string,
  input: Partial<Omit<CycleMosqueInput, 'cycleId' | 'mosqueId'>>,
  session: SessionContext
) {
  const db = getDb();
  const [existing] = await db
    .select()
    .from(schema.cycleMosques)
    .where(eq(schema.cycleMosques.id, id))
    .limit(1);

  if (!existing) throw new AppError('تنظیمات مسجد در این دوره یافت نشد.', 404, 'NOT_FOUND');
  assertMosqueAccess(session, existing.mosqueId);

  const nextMinAge = input.minAge ?? existing.minAge;
  const nextMaxAge = input.maxAge ?? existing.maxAge;
  if (nextMinAge < 1 || nextMaxAge < nextMinAge) {
    throw new AppError('محدوده سنی واردشده معتبر نیست.');
  }
  if (input.capacity !== undefined && input.capacity < 0) {
    throw new AppError('ظرفیت نمی‌تواند منفی باشد.');
  }

  const [updated] = await db
    .update(schema.cycleMosques)
    .set({
      ...(input.programType !== undefined ? { programType: input.programType } : {}),
      ...(input.titleSuffix !== undefined
        ? { titleSuffix: input.titleSuffix?.trim() || null }
        : {}),
      ...(input.acceptedGender !== undefined ? { acceptedGender: input.acceptedGender } : {}),
      minAge: nextMinAge,
      maxAge: nextMaxAge,
      ...(input.capacity !== undefined ? { capacity: input.capacity } : {}),
      ...(input.feeToman !== undefined ? { feeToman: input.feeToman } : {}),
      ...(input.description !== undefined
        ? { description: input.description?.trim() || null }
        : {}),
      ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
      updatedAt: new Date(),
    })
    .where(eq(schema.cycleMosques.id, id))
    .returning();

  return updated;
}

export async function getOccupiedCountForCycleMosque(
  tx: Parameters<Parameters<ReturnType<typeof getDb>['transaction']>[0]>[0],
  cycleMosqueId: string,
  capacityMode: CapacityMode,
  excludeRegistrationId?: string
): Promise<number> {
  const conditions = [
    eq(schema.registrations.cycleMosqueId, cycleMosqueId),
    isNull(schema.registrations.deletedAt),
  ];

  if (excludeRegistrationId) {
    conditions.push(ne(schema.registrations.id, excludeRegistrationId));
  }

  if (capacityMode === 'APPROVED_ONLY') {
    conditions.push(eq(schema.registrations.status, 'APPROVED'));
  } else {
    conditions.push(inArray(schema.registrations.status, ['PENDING', 'APPROVED']));
  }

  const [res] = await tx
    .select({ cnt: sql<number>`count(*)::int` })
    .from(schema.registrations)
    .where(and(...conditions));

  return res?.cnt ?? 0;
}
