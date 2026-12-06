import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { eq } from 'drizzle-orm';
import { schema } from '@/db';
import type { SessionContext } from '@/modules/auth/session';
import { getPublicCardByToken } from '@/modules/cards/service';
import {
  approveServant,
  createServantRegistration,
  listServantsForAdmin,
} from '@/modules/servants/service';
import { createTestDatabase } from '../helpers/test-db';

describe('ثبت‌نام خادمین، جداسازی دسترسی مساجد و صدور کارت اختصاصی خادم', () => {
  let ctx: Awaited<ReturnType<typeof createTestDatabase>>;

  beforeEach(async () => {
    ctx = await createTestDatabase();
  });

  afterEach(async () => {
    await ctx.cleanup();
  });

  it('خادم ثبت‌نام و تأیید می‌شود، کارت متمایز خادم صادر می‌گردد و مدیر مسجد دیگر دسترسی ندارد', async () => {
    const mosques = await ctx.db.select().from(schema.mosques);
    const jame = mosques.find((m) => m.name.includes('جامع'))!;
    const ghadir = mosques.find((m) => m.name.includes('الغدیر'))!;
    const [jameUser] = await ctx.db
      .select()
      .from(schema.users)
      .where(eq(schema.users.username, 'jame_admin'))
      .limit(1);
    const [ghadirUser] = await ctx.db
      .select()
      .from(schema.users)
      .where(eq(schema.users.username, 'ghadir_admin'))
      .limit(1);

    const reg = await createServantRegistration({
      firstName: 'حسن',
      lastName: 'نوری',
      nationalCode: '0010350829',
      gender: 'MALE',
      mobile: '09128887766',
      mosqueId: jame.id,
      roleTitle: 'انتظامات و پذیرش',
    });
    expect(reg.servant.trackingCode).toMatch(/^KHD-1406-\d{6}$/);

    // جلوگیری از ثبت‌نام تکراری خادم با همین کد ملی در دوره جاری
    await expect(
      createServantRegistration({
        firstName: 'حسن',
        lastName: 'نوری',
        nationalCode: '0010350829',
        gender: 'MALE',
        mobile: '09128887766',
        mosqueId: jame.id,
        roleTitle: 'فرهنگی',
      })
    ).rejects.toMatchObject({ code: 'DUPLICATE_SERVANT_NATIONAL_CODE' });

    const ghadirSession: SessionContext = {
      sessionId: 's-gh',
      userId: ghadirUser.id,
      fullName: ghadirUser.fullName,
      username: ghadirUser.username,
      role: 'MOSQUE_ADMIN',
      mosqueIds: [ghadir.id],
      mosques: [{ id: ghadir.id, name: ghadir.name }],
    };

    // مدیر مسجد الغدیر نباید خادم مسجد جامع را ببیند یا تأیید کند
    const visibleToGhadir = await listServantsForAdmin(ghadirSession, {});
    expect(visibleToGhadir.some((s) => s.id === reg.servant.id)).toBe(false);
    await expect(
      approveServant(reg.servant.id, ghadirSession, 'http://localhost:3000')
    ).rejects.toMatchObject({ statusCode: 403, code: 'FORBIDDEN_MOSQUE_ACCESS' });

    const jameSession: SessionContext = {
      sessionId: 's-jm',
      userId: jameUser.id,
      fullName: jameUser.fullName,
      username: jameUser.username,
      role: 'MOSQUE_ADMIN',
      mosqueIds: [jame.id],
      mosques: [{ id: jame.id, name: jame.name }],
    };

    const approved = await approveServant(reg.servant.id, jameSession, 'http://localhost:3000');
    expect(approved.servant.status).toBe('APPROVED');
    expect(approved.card.cardType).toBe('KHADEM');
    expect(approved.card.cardNumber).toMatch(/^KHD-1406-\d{6}$/);

    const cardView = await getPublicCardByToken(
      approved.card.verifyToken,
      'http://localhost:3000'
    );
    expect(cardView?.isValid).toBe(true);
    expect(cardView?.cardType).toBe('KHADEM');
    expect(cardView?.roleTitle).toBe('انتظامات و پذیرش');
    expect(cardView?.templateConfig.subtitle).toContain('خادم');
  });
});
