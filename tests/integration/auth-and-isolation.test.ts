import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { eq } from 'drizzle-orm';
import { schema } from '@/db';
import type { SessionContext } from '@/modules/auth/session';
import { assertMosqueAccess, requireSuperAdmin } from '@/modules/auth/guards';
import { verifyPassword } from '@/modules/auth/password';
import { listMosques } from '@/modules/mosques/service';
import { createAdminUser } from '@/modules/users/service';
import {
  approveRegistration,
  createPublicRegistration,
  listRegistrationsForAdmin,
  updateRegistrationByAdmin,
} from '@/modules/registrations/service';
import { createTestDatabase } from '../helpers/test-db';

describe('احراز هویت، سقف ۲ مدیر مسجد و جداسازی کامل مساجد در سرور', () => {
  let ctx: Awaited<ReturnType<typeof createTestDatabase>>;

  beforeEach(async () => {
    ctx = await createTestDatabase();
  });

  afterEach(async () => {
    await ctx.cleanup();
  });

  it('رمز عبور هش‌شده به‌درستی بررسی می‌شود', async () => {
    const [admin] = await ctx.db
      .select()
      .from(schema.users)
      .where(eq(schema.users.username, 'admin'))
      .limit(1);
    expect(admin).toBeTruthy();
    expect(admin.passwordHash).not.toBe('Admin@1406');
    expect(await verifyPassword('Admin@1406', admin.passwordHash)).toBe(true);
    expect(await verifyPassword('WrongPassword', admin.passwordHash)).toBe(false);
  });

  it('برای هر مسجد حداکثر ۲ مدیر فعال اجازه ثبت دارد', async () => {
    const [jame] = await ctx.db
      .select()
      .from(schema.mosques)
      .where(eq(schema.mosques.name, 'مسجد جامع امام علی (ع)'))
      .limit(1);

    // مسجد جامع در seed یک مدیر دارد؛ مدیر دوم باید موفق شود
    await createAdminUser({
      fullName: 'مدیر دوم مسجد جامع',
      username: 'jame_admin_2',
      password: 'Password123',
      role: 'MOSQUE_ADMIN',
      mosqueId: jame.id,
    });

    // مدیر سوم باید مسدود شود
    await expect(
      createAdminUser({
        fullName: 'مدیر سوم مسجد جامع',
        username: 'jame_admin_3',
        password: 'Password123',
        role: 'MOSQUE_ADMIN',
        mosqueId: jame.id,
      })
    ).rejects.toMatchObject({ code: 'MAX_MOSQUE_ADMINS_REACHED' });
  });

  it('مدیر یک مسجد به ثبت‌نام‌ها و عملیات مسجد دیگر دسترسی ندارد', async () => {
    const mosques = await ctx.db.select().from(schema.mosques);
    const jame = mosques.find((m) => m.name.includes('جامع'))!;
    const ghadir = mosques.find((m) => m.name.includes('الغدیر'))!;
    const [phase] = await ctx.db.select().from(schema.pardisPhases).limit(1);
    const cycleMosques = await ctx.db.select().from(schema.cycleMosques);
    const ghadirProgram = cycleMosques.find(
      (cm) => cm.mosqueId === ghadir.id && cm.programType === 'STUDENT_GIRLS'
    )!;

    // ثبت یک معتکف در مسجد الغدیر
    const regRes = await createPublicRegistration({
      firstName: 'فاطمه',
      lastName: 'کریمی',
      nationalCode: '0010350829',
      birthDateJalali: '1390/02/10',
      gender: 'FEMALE',
      mobile: '09121112233',
      parentMobile: '09121112200',
      phaseId: phase.id,
      cycleMosqueId: ghadirProgram.id,
    });

    const jameAdminSession: SessionContext = {
      sessionId: 's1',
      userId: (
        await ctx.db
          .select()
          .from(schema.users)
          .where(eq(schema.users.username, 'jame_admin'))
          .limit(1)
      )[0].id,
      fullName: 'مدیر مسجد جامع',
      username: 'jame_admin',
      role: 'MOSQUE_ADMIN',
      mosqueIds: [jame.id],
      mosques: [{ id: jame.id, name: jame.name }],
    };

    // ۱. مدیر مسجد جامع فقط مسجد خودش را در لیست می‌بیند
    const visibleMosques = await listMosques(jameAdminSession);
    expect(visibleMosques).toHaveLength(1);
    expect(visibleMosques[0].id).toBe(jame.id);

    // ۲. مدیر مسجد جامع ثبت‌نام الغدیر را نمی‌بیند
    const visibleRegs = await listRegistrationsForAdmin(jameAdminSession, {});
    expect(visibleRegs.some((r) => r.id === regRes.registration.id)).toBe(false);

    // ۳. دسترسی مستقیم با شناسه مسجد یا پرونده الغدیر باید 403 بدهد
    expect(() => assertMosqueAccess(jameAdminSession, ghadir.id)).toThrow();
    expect(() => requireSuperAdmin(jameAdminSession)).toThrow();

    await expect(
      approveRegistration(regRes.registration.id, jameAdminSession, 'http://localhost:3000')
    ).rejects.toMatchObject({ statusCode: 403, code: 'FORBIDDEN_MOSQUE_ACCESS' });

    await expect(
      updateRegistrationByAdmin(regRes.registration.id, { firstName: 'هک' }, jameAdminSession)
    ).rejects.toMatchObject({ statusCode: 403, code: 'FORBIDDEN_MOSQUE_ACCESS' });
  });
});
