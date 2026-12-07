import { and, desc, eq, isNull, ne } from 'drizzle-orm';
import { getDb, schema } from '@/db';
import { AppError } from '@/lib/http';
import { parseJalaliDateTimeToUtc } from '@/lib/jalali';

export async function listCycles() {
  const db = getDb();
  return db.select().from(schema.cycles).orderBy(desc(schema.cycles.jalaliYear), desc(schema.cycles.createdAt));
}

export async function getActiveCycle() {
  const db = getDb();
  const rows = await db
    .select()
    .from(schema.cycles)
    .where(eq(schema.cycles.isActive, true))
    .limit(1);
  return rows[0] ?? null;
}

export async function getCycleById(id: string) {
  const db = getDb();
  const rows = await db.select().from(schema.cycles).where(eq(schema.cycles.id, id)).limit(1);
  return rows[0] ?? null;
}

export interface CycleInput {
  title: string;
  jalaliYear: number;
  startDateJalali: string;
  endDateJalali: string;
  registrationStartsAtJalali: string;
  registrationStartsTime?: string;
  registrationEndsAtJalali: string;
  registrationEndsTime?: string;
  isActive?: boolean;
  isArchived?: boolean;
  description?: string | null;
}

export async function createCycle(input: CycleInput) {
  const db = getDb();
  const startDate = parseJalaliDateTimeToUtc(input.startDateJalali, '06:00');
  const endDate = parseJalaliDateTimeToUtc(input.endDateJalali, '22:00');
  const registrationStartsAt = parseJalaliDateTimeToUtc(
    input.registrationStartsAtJalali,
    input.registrationStartsTime || '08:00'
  );
  const registrationEndsAt = parseJalaliDateTimeToUtc(
    input.registrationEndsAtJalali,
    input.registrationEndsTime || '23:59'
  );

  if (endDate <= startDate) {
    throw new AppError('تاریخ پایان اعتکاف باید بعد از تاریخ شروع آن باشد.');
  }
  if (registrationEndsAt <= registrationStartsAt) {
    throw new AppError('زمان پایان ثبت‌نام باید بعد از زمان شروع ثبت‌نام باشد.');
  }

  return db.transaction(async (tx) => {
    if (input.isActive) {
      await tx.update(schema.cycles).set({ isActive: false, updatedAt: new Date() });
    }
    const [created] = await tx
      .insert(schema.cycles)
      .values({
        title: input.title.trim(),
        jalaliYear: input.jalaliYear,
        startDate,
        endDate,
        registrationStartsAt,
        registrationEndsAt,
        isActive: Boolean(input.isActive),
        isArchived: Boolean(input.isArchived),
        description: input.description?.trim() || null,
      })
      .returning();
    return created;
  });
}

export async function updateCycle(id: string, input: Partial<CycleInput>) {
  const db = getDb();
  const existing = await getCycleById(id);
  if (!existing) throw new AppError('دوره مورد نظر یافت نشد.', 404, 'NOT_FOUND');

  const startDate = input.startDateJalali
    ? parseJalaliDateTimeToUtc(input.startDateJalali, '06:00')
    : existing.startDate;
  const endDate = input.endDateJalali
    ? parseJalaliDateTimeToUtc(input.endDateJalali, '22:00')
    : existing.endDate;
  const registrationStartsAt = input.registrationStartsAtJalali
    ? parseJalaliDateTimeToUtc(
        input.registrationStartsAtJalali,
        input.registrationStartsTime || '08:00'
      )
    : existing.registrationStartsAt;
  const registrationEndsAt = input.registrationEndsAtJalali
    ? parseJalaliDateTimeToUtc(
        input.registrationEndsAtJalali,
        input.registrationEndsTime || '23:59'
      )
    : existing.registrationEndsAt;

  if (endDate <= startDate) {
    throw new AppError('تاریخ پایان اعتکاف باید بعد از تاریخ شروع آن باشد.');
  }
  if (registrationEndsAt <= registrationStartsAt) {
    throw new AppError('زمان پایان ثبت‌نام باید بعد از زمان شروع ثبت‌نام باشد.');
  }

  return db.transaction(async (tx) => {
    if (input.isActive === true) {
      await tx
        .update(schema.cycles)
        .set({ isActive: false, updatedAt: new Date() })
        .where(ne(schema.cycles.id, id));
    }

    const [updated] = await tx
      .update(schema.cycles)
      .set({
        ...(input.title !== undefined ? { title: input.title.trim() } : {}),
        ...(input.jalaliYear !== undefined ? { jalaliYear: input.jalaliYear } : {}),
        startDate,
        endDate,
        registrationStartsAt,
        registrationEndsAt,
        ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
        ...(input.isArchived !== undefined ? { isArchived: input.isArchived } : {}),
        ...(input.description !== undefined
          ? { description: input.description?.trim() || null }
          : {}),
        updatedAt: new Date(),
      })
      .where(eq(schema.cycles.id, id))
      .returning();

    return updated;
  });
}

/**
 * کپی تنظیمات مساجد از دوره مبدأ به دوره مقصد بدون تغییر در داده‌های دوره مبدأ
 */
export async function copyCycleMosquesFromCycle(targetCycleId: string, sourceCycleId: string) {
  if (targetCycleId === sourceCycleId) {
    throw new AppError('دوره مبدأ و مقصد نمی‌توانند یکسان باشند.');
  }
  const db = getDb();
  const [targetCycle, sourceCycle] = await Promise.all([
    getCycleById(targetCycleId),
    getCycleById(sourceCycleId),
  ]);
  if (!targetCycle || !sourceCycle) {
    throw new AppError('دوره مبدأ یا مقصد یافت نشد.', 404, 'NOT_FOUND');
  }

  const sourceConfigs = await db
    .select()
    .from(schema.cycleMosques)
    .where(eq(schema.cycleMosques.cycleId, sourceCycleId));

  if (sourceConfigs.length === 0) {
    throw new AppError('در دوره مبدأ هیچ برنامه‌ای برای مساجد تعریف نشده است.');
  }

  const existingTarget = await db
    .select()
    .from(schema.cycleMosques)
    .where(eq(schema.cycleMosques.cycleId, targetCycleId));

  const existingKeys = new Set(
    existingTarget.map((c) => `${c.mosqueId}:${c.programType}:${c.titleSuffix ?? ''}`)
  );

  const toInsert = sourceConfigs
    .filter((c) => !existingKeys.has(`${c.mosqueId}:${c.programType}:${c.titleSuffix ?? ''}`))
    .map((c) => ({
      cycleId: targetCycleId,
      mosqueId: c.mosqueId,
      programType: c.programType,
      titleSuffix: c.titleSuffix,
      acceptedGender: c.acceptedGender,
      minAge: c.minAge,
      maxAge: c.maxAge,
      capacity: c.capacity,
      feeToman: c.feeToman,
      description: c.description,
      isActive: c.isActive,
    }));

  if (toInsert.length === 0) {
    return { copiedCount: 0 };
  }

  await db.insert(schema.cycleMosques).values(toInsert);
  return { copiedCount: toInsert.length };
}

export async function deleteCycle(id: string) {
  const db = getDb();
  const existing = await getCycleById(id);
  if (!existing) {
    throw new AppError('دوره مورد نظر یافت نشد.', 404, 'NOT_FOUND');
  }

  const [regRef] = await db
    .select({ id: schema.registrations.id })
    .from(schema.registrations)
    .where(and(eq(schema.registrations.cycleId, id), isNull(schema.registrations.deletedAt)))
    .limit(1);

  if (regRef) {
    throw new AppError(
      'این دوره دارای پرونده ثبت‌نام معتکف است و قابل حذف نیست. می‌توانید آن را غیرفعال یا بایگانی کنید.',
      409,
      'CYCLE_HAS_REGISTRATIONS'
    );
  }

  const [srvRef] = await db
    .select({ id: schema.servants.id })
    .from(schema.servants)
    .where(and(eq(schema.servants.cycleId, id), isNull(schema.servants.deletedAt)))
    .limit(1);

  if (srvRef) {
    throw new AppError(
      'این دوره دارای درخواست خادم ثبت‌شده است و قابل حذف نیست.',
      409,
      'CYCLE_HAS_SERVANTS'
    );
  }

  await db.transaction(async (tx) => {
    await tx.delete(schema.registrations).where(eq(schema.registrations.cycleId, id));
    await tx.delete(schema.servants).where(eq(schema.servants.cycleId, id));
    await tx.delete(schema.cardTemplates).where(eq(schema.cardTemplates.cycleId, id));
    await tx.delete(schema.cycleMosques).where(eq(schema.cycleMosques.cycleId, id));
    await tx.delete(schema.cycles).where(eq(schema.cycles.id, id));
  });

  return existing;
}
