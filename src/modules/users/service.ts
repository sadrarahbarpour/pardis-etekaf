import { and, asc, eq, ne, sql } from 'drizzle-orm';
import { getDb, schema } from '@/db';
import { AppError } from '@/lib/http';
import { hashPassword } from '@/modules/auth/password';
import { normalizeIranMobile, isValidIranMobile } from '@/lib/validation';
import { toAsciiDigits } from '@/lib/jalali';

export async function listAdminUsers() {
  const db = getDb();
  const userRows = await db
    .select({
      id: schema.users.id,
      fullName: schema.users.fullName,
      username: schema.users.username,
      mobile: schema.users.mobile,
      role: schema.users.role,
      isActive: schema.users.isActive,
      lastLoginAt: schema.users.lastLoginAt,
      createdAt: schema.users.createdAt,
    })
    .from(schema.users)
    .orderBy(asc(schema.users.createdAt));

  const assignments = await db
    .select({
      userId: schema.mosqueAdmins.userId,
      mosqueId: schema.mosques.id,
      mosqueName: schema.mosques.name,
    })
    .from(schema.mosqueAdmins)
    .innerJoin(schema.mosques, eq(schema.mosqueAdmins.mosqueId, schema.mosques.id))
    .where(eq(schema.mosqueAdmins.isActive, true));

  const map = new Map<string, Array<{ mosqueId: string; mosqueName: string }>>();
  for (const a of assignments) {
    const arr = map.get(a.userId) ?? [];
    arr.push({ mosqueId: a.mosqueId, mosqueName: a.mosqueName });
    map.set(a.userId, arr);
  }

  return userRows.map((u) => ({
    ...u,
    mosques: map.get(u.id) ?? [],
  }));
}

async function assertMosqueAdminCapacity(
  tx: Parameters<Parameters<ReturnType<typeof getDb>['transaction']>[0]>[0],
  mosqueId: string,
  excludeUserId?: string
) {
  const conditions = [
    eq(schema.mosqueAdmins.mosqueId, mosqueId),
    eq(schema.mosqueAdmins.isActive, true),
    eq(schema.users.isActive, true),
  ];
  if (excludeUserId) {
    conditions.push(ne(schema.mosqueAdmins.userId, excludeUserId));
  }

  const [res] = await tx
    .select({ cnt: sql<number>`count(*)::int` })
    .from(schema.mosqueAdmins)
    .innerJoin(schema.users, eq(schema.mosqueAdmins.userId, schema.users.id))
    .where(and(...conditions));

  if ((res?.cnt ?? 0) >= 2) {
    throw new AppError(
      'هر مسجد در هر زمان حداکثر می‌تواند ۲ مدیر فعال داشته باشد.',
      409,
      'MAX_MOSQUE_ADMINS_REACHED'
    );
  }
}

export async function createAdminUser(input: {
  fullName: string;
  username: string;
  mobile?: string | null;
  password: string;
  role: 'SUPER_ADMIN' | 'MOSQUE_ADMIN';
  mosqueId?: string | null;
}) {
  const db = getDb();
  const username = toAsciiDigits(input.username).trim().toLowerCase();
  if (username.length < 3) {
    throw new AppError('نام کاربری باید حداقل ۳ کاراکتر باشد.');
  }
  if (input.password.length < 8) {
    throw new AppError('رمز عبور باید حداقل ۸ کاراکتر باشد.');
  }

  let mobile: string | null = null;
  if (input.mobile && input.mobile.trim()) {
    mobile = normalizeIranMobile(input.mobile);
    if (!isValidIranMobile(mobile)) {
      throw new AppError('شماره همراه واردشده معتبر نیست.');
    }
  }

  if (input.role === 'MOSQUE_ADMIN' && !input.mosqueId) {
    throw new AppError('برای مدیر مسجد، انتخاب مسجد الزامی است.');
  }

  const passwordHash = await hashPassword(input.password);

  return db.transaction(async (tx) => {
    const existing = await tx
      .select({ id: schema.users.id })
      .from(schema.users)
      .where(eq(schema.users.username, username))
      .limit(1);
    if (existing[0]) {
      throw new AppError('این نام کاربری قبلاً ثبت شده است.', 409, 'USERNAME_EXISTS');
    }

    if (input.role === 'MOSQUE_ADMIN' && input.mosqueId) {
      await assertMosqueAdminCapacity(tx, input.mosqueId);
    }

    const [created] = await tx
      .insert(schema.users)
      .values({
        fullName: input.fullName.trim(),
        username,
        mobile,
        passwordHash,
        role: input.role,
        isActive: true,
      })
      .returning({
        id: schema.users.id,
        fullName: schema.users.fullName,
        username: schema.users.username,
        mobile: schema.users.mobile,
        role: schema.users.role,
        isActive: schema.users.isActive,
      });

    if (input.role === 'MOSQUE_ADMIN' && input.mosqueId) {
      await tx.insert(schema.mosqueAdmins).values({
        userId: created.id,
        mosqueId: input.mosqueId,
        isActive: true,
      });
    }

    return created;
  });
}

export async function updateAdminUser(
  userId: string,
  input: {
    fullName?: string;
    mobile?: string | null;
    password?: string;
    isActive?: boolean;
    mosqueId?: string | null;
  }
) {
  const db = getDb();
  const [existing] = await db
    .select()
    .from(schema.users)
    .where(eq(schema.users.id, userId))
    .limit(1);

  if (!existing) throw new AppError('کاربر یافت نشد.', 404, 'NOT_FOUND');

  let mobile = existing.mobile;
  if (input.mobile !== undefined) {
    if (input.mobile && input.mobile.trim()) {
      mobile = normalizeIranMobile(input.mobile);
      if (!isValidIranMobile(mobile)) throw new AppError('شماره همراه معتبر نیست.');
    } else {
      mobile = null;
    }
  }

  let passwordHash = existing.passwordHash;
  if (input.password && input.password.trim()) {
    if (input.password.length < 8) {
      throw new AppError('رمز عبور جدید باید حداقل ۸ کاراکتر باشد.');
    }
    passwordHash = await hashPassword(input.password);
  }

  return db.transaction(async (tx) => {
    const nextIsActive = input.isActive ?? existing.isActive;

    if (existing.role === 'MOSQUE_ADMIN' && input.mosqueId) {
      if (nextIsActive) {
        await assertMosqueAdminCapacity(tx, input.mosqueId, existing.id);
      }
      await tx.delete(schema.mosqueAdmins).where(eq(schema.mosqueAdmins.userId, existing.id));
      await tx.insert(schema.mosqueAdmins).values({
        userId: existing.id,
        mosqueId: input.mosqueId,
        isActive: true,
      });
    }

    const [updated] = await tx
      .update(schema.users)
      .set({
        ...(input.fullName !== undefined ? { fullName: input.fullName.trim() } : {}),
        mobile,
        passwordHash,
        isActive: nextIsActive,
        updatedAt: new Date(),
      })
      .where(eq(schema.users.id, existing.id))
      .returning({
        id: schema.users.id,
        fullName: schema.users.fullName,
        username: schema.users.username,
        mobile: schema.users.mobile,
        role: schema.users.role,
        isActive: schema.users.isActive,
      });

    return updated;
  });
}
