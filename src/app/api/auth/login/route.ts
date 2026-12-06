import { eq } from 'drizzle-orm';
import { z } from 'zod';
import { getDb, schema } from '@/db';
import { AppError, jsonError, jsonOk } from '@/lib/http';
import { toAsciiDigits } from '@/lib/jalali';
import { verifyPassword } from '@/modules/auth/password';
import {
  createAdminSession,
  getRequestMeta,
  setSessionCookie,
} from '@/modules/auth/session';
import { logAudit } from '@/modules/auth/audit';

const loginSchema = z.object({
  username: z.string().min(1, 'نام کاربری الزامی است.'),
  password: z.string().min(1, 'رمز عبور الزامی است.'),
});

const MAX_FAILED_ATTEMPTS = 5;
const LOCK_MINUTES = 10;

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      throw new AppError(parsed.error.issues[0]?.message || 'اطلاعات ورود معتبر نیست.');
    }

    const username = toAsciiDigits(parsed.data.username).trim().toLowerCase();
    const db = getDb();
    const meta = await getRequestMeta();

    const [user] = await db
      .select()
      .from(schema.users)
      .where(eq(schema.users.username, username))
      .limit(1);

    if (!user || !user.isActive) {
      throw new AppError('نام کاربری یا رمز عبور نادرست است.', 401, 'INVALID_CREDENTIALS');
    }

    if (user.lockedUntil && user.lockedUntil > new Date()) {
      throw new AppError(
        'حساب کاربری به دلیل چند بار تلاش ناموفق موقتاً قفل شده است. لطفاً ۱۰ دقیقه دیگر تلاش کنید.',
        429,
        'ACCOUNT_LOCKED'
      );
    }

    const valid = await verifyPassword(parsed.data.password, user.passwordHash);
    if (!valid) {
      const nextAttempts = user.failedLoginAttempts + 1;
      const lockedUntil =
        nextAttempts >= MAX_FAILED_ATTEMPTS
          ? new Date(Date.now() + LOCK_MINUTES * 60 * 1000)
          : null;

      await db
        .update(schema.users)
        .set({
          failedLoginAttempts: nextAttempts,
          lockedUntil,
          updatedAt: new Date(),
        })
        .where(eq(schema.users.id, user.id));

      throw new AppError('نام کاربری یا رمز عبور نادرست است.', 401, 'INVALID_CREDENTIALS');
    }

    await db
      .update(schema.users)
      .set({
        failedLoginAttempts: 0,
        lockedUntil: null,
        lastLoginAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(schema.users.id, user.id));

    const { rawToken, expiresAt } = await createAdminSession(user.id, meta);
    await setSessionCookie(rawToken, expiresAt);

    await logAudit({
      actorUserId: user.id,
      actorRole: user.role,
      action: 'AUTH_LOGIN_SUCCESS',
      entityType: 'user',
      entityId: user.id,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return jsonOk({
      user: {
        id: user.id,
        fullName: user.fullName,
        username: user.username,
        role: user.role,
      },
    });
  } catch (err) {
    return jsonError(err);
  }
}
