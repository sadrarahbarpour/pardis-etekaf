import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { eq } from 'drizzle-orm';
import { schema } from '@/db';
import type { SessionContext } from '@/modules/auth/session';
import { copyCycleMosquesFromCycle, createCycle } from '@/modules/cycles/service';
import { getPublicCardByToken } from '@/modules/cards/service';
import {
  approveRegistration,
  createPublicRegistration,
  getEligibleMosquesForApplicant,
  getRegistrationWindowStatus,
} from '@/modules/registrations/service';
import { createTestDatabase } from '../helpers/test-db';

// تولید کد ملی معتبر ایران برای تست‌های تجمیعی
function makeValidNationalCode(seedNum: number): string {
  const base = String(seedNum).padStart(9, '0').slice(0, 9);
  let sum = 0;
  for (let i = 0; i < 9; i += 1) {
    sum += Number(base[i]) * (10 - i);
  }
  const rem = sum % 11;
  const check = rem < 2 ? rem : 11 - rem;
  return `${base}${check}`;
}

describe('دوره‌ها، فیلتر سنی و جنسیتی، هم‌زمانی ظرفیت و صدور کارت دیجیتال', () => {
  let ctx: Awaited<ReturnType<typeof createTestDatabase>>;

  beforeEach(async () => {
    ctx = await createTestDatabase();
  });

  afterEach(async () => {
    await ctx.cleanup();
  });

  it('فیلتر دانش‌آموزی ۱۲ تا ۲۰ سال و الزام شماره والدین زیر ۱۸ سال را دقیق اعمال می‌کند', async () => {
    // پسر ۱۴ ساله (متولد ۱۳۹۱/۰۱/۰۱) -> باید دانش‌آموزی پسران را ببیند و شماره والدین الزامی باشد
    const boy14 = await getEligibleMosquesForApplicant({
      gender: 'MALE',
      birthDateJalali: '1391/01/01',
    });
    expect(boy14.computedAge).toBe(14);
    expect(boy14.requiresParentMobile).toBe(true);
    expect(boy14.eligibleMosques.some((m) => m.programType === 'STUDENT_BOYS')).toBe(true);
    expect(boy14.eligibleMosques.some((m) => m.programType === 'STUDENT_GIRLS')).toBe(false);

    // پسر ۲۱ ساله (متولد ۱۳۸۴/۰۱/۰۱) -> نباید بتواند در دانش‌آموزی ثبت‌نام کند، فقط عمومی برادران را می‌بیند
    const man21 = await getEligibleMosquesForApplicant({
      gender: 'MALE',
      birthDateJalali: '1384/01/01',
    });
    expect(man21.computedAge).toBe(21);
    expect(man21.requiresParentMobile).toBe(false);
    expect(man21.eligibleMosques.some((m) => m.programType === 'STUDENT_BOYS')).toBe(false);
    expect(man21.eligibleMosques.some((m) => m.programType === 'PUBLIC_MEN')).toBe(true);

    const [phase] = await ctx.db.select().from(schema.pardisPhases).limit(1);
    const [studentBoys] = await ctx.db
      .select()
      .from(schema.cycleMosques)
      .where(eq(schema.cycleMosques.programType, 'STUDENT_BOYS'))
      .limit(1);

    // زیر ۱۸ سال بدون شماره والدین رد می‌شود
    await expect(
      createPublicRegistration({
        firstName: 'محمد',
        lastName: 'رضایی',
        nationalCode: makeValidNationalCode(123456701),
        birthDateJalali: '1391/01/01',
        gender: 'MALE',
        mobile: '09120001122',
        phaseId: phase.id,
        cycleMosqueId: studentBoys.id,
      })
    ).rejects.toMatchObject({ code: 'PARENT_MOBILE_REQUIRED' });

    // ۲۱ ساله روی برنامه دانش‌آموزی (۱۲-۲۰) سمت سرور رد می‌شود
    await expect(
      createPublicRegistration({
        firstName: 'حسین',
        lastName: 'علوی',
        nationalCode: makeValidNationalCode(123456702),
        birthDateJalali: '1384/01/01',
        gender: 'MALE',
        mobile: '09120001123',
        phaseId: phase.id,
        cycleMosqueId: studentBoys.id,
      })
    ).rejects.toMatchObject({ code: 'AGE_OUT_OF_RANGE' });
  });

  it('از ثبت‌نام تکراری با کد ملی جلوگیری و امکان استثنا و اتصال والد و فرزند را فراهم می‌کند', async () => {
    const [phase] = await ctx.db.select().from(schema.pardisPhases).limit(1);
    const [motherChild] = await ctx.db
      .select()
      .from(schema.cycleMosques)
      .where(eq(schema.cycleMosques.programType, 'MOTHER_CHILD'))
      .limit(1);

    const motherNid = makeValidNationalCode(223456701);
    const childNid = makeValidNationalCode(223456702);

    // ثبت‌نام مادر
    const motherRes = await createPublicRegistration({
      firstName: 'زهرا',
      lastName: 'مرادی',
      nationalCode: motherNid,
      birthDateJalali: '1365/05/05',
      gender: 'FEMALE',
      mobile: '09123334455',
      phaseId: phase.id,
      cycleMosqueId: motherChild.id,
      familyRole: 'PARENT',
    });

    // ثبت‌نام تکراری مادر در همان دوره رد می‌شود
    await expect(
      createPublicRegistration({
        firstName: 'زهرا',
        lastName: 'مرادی',
        nationalCode: motherNid,
        birthDateJalali: '1365/05/05',
        gender: 'FEMALE',
        mobile: '09123334455',
        phaseId: phase.id,
        cycleMosqueId: motherChild.id,
      })
    ).rejects.toMatchObject({ code: 'DUPLICATE_NATIONAL_CODE' });

    // ثبت‌نام فرزند با اتصال به کد ملی مادر
    const childRes = await createPublicRegistration({
      firstName: 'سارا',
      lastName: 'مرادی',
      nationalCode: childNid,
      birthDateJalali: '1396/04/04',
      gender: 'FEMALE',
      mobile: '09123334455',
      parentMobile: '09123334455',
      phaseId: phase.id,
      cycleMosqueId: motherChild.id,
      familyRole: 'CHILD',
      parentNationalCode: motherNid,
    });

    expect(childRes.registration.familyGroupId).toBeTruthy();
    const [updatedMother] = await ctx.db
      .select()
      .from(schema.registrations)
      .where(eq(schema.registrations.id, motherRes.registration.id));
    expect(updatedMother.familyGroupId).toBe(childRes.registration.familyGroupId);
  });

  it('در ثبت‌نام هم‌زمان روی آخرین ظرفیت‌ها هرگز بیش از ظرفیت ثبت نمی‌کند', async () => {
    const [phase] = await ctx.db.select().from(schema.pardisPhases).limit(1);
    const [publicWomen] = await ctx.db
      .select()
      .from(schema.cycleMosques)
      .where(eq(schema.cycleMosques.programType, 'PUBLIC_WOMEN'))
      .limit(1);

    // کاهش ظرفیت به ۲ نفر
    await ctx.db
      .update(schema.cycleMosques)
      .set({ capacity: 2 })
      .where(eq(schema.cycleMosques.id, publicWomen.id));

    // ارسال ۸ درخواست هم‌زمان
    const attempts = Array.from({ length: 8 }, (_, idx) =>
      createPublicRegistration({
        firstName: `معتکف${idx}`,
        lastName: 'تست',
        nationalCode: makeValidNationalCode(330000000 + idx),
        birthDateJalali: '1375/03/10',
        gender: 'FEMALE',
        mobile: `0912555000${idx}`,
        phaseId: phase.id,
        cycleMosqueId: publicWomen.id,
      })
    );

    const results = await Promise.allSettled(attempts);
    const fulfilled = results.filter((r) => r.status === 'fulfilled');
    const rejected = results.filter((r) => r.status === 'rejected');

    expect(fulfilled).toHaveLength(2);
    expect(rejected).toHaveLength(6);
  });

  it('تأیید درخواست، کارت دیجیتال معتبر و پیامک می‌سازد و ایجاد دوره جدید اطلاعات قبل را حفظ می‌کند', async () => {
    const [phase] = await ctx.db.select().from(schema.pardisPhases).limit(1);
    const [studentBoys] = await ctx.db
      .select()
      .from(schema.cycleMosques)
      .where(eq(schema.cycleMosques.programType, 'STUDENT_BOYS'))
      .limit(1);
    const [superAdmin] = await ctx.db
      .select()
      .from(schema.users)
      .where(eq(schema.users.username, 'admin'))
      .limit(1);

    const reg = await createPublicRegistration({
      firstName: 'امیرحسین',
      lastName: 'موسوی',
      nationalCode: makeValidNationalCode(440000001),
      birthDateJalali: '1391/06/15',
      gender: 'MALE',
      mobile: '09127778899',
      parentMobile: '09127778800',
      phaseId: phase.id,
      cycleMosqueId: studentBoys.id,
    });

    const superSession: SessionContext = {
      sessionId: 's-super',
      userId: superAdmin.id,
      fullName: superAdmin.fullName,
      username: superAdmin.username,
      role: 'SUPER_ADMIN',
      mosqueIds: [],
      mosques: [],
    };

    const approved = await approveRegistration(
      reg.registration.id,
      superSession,
      'http://localhost:3000'
    );
    expect(approved.registration.status).toBe('APPROVED');
    expect(approved.card.cardNumber).toMatch(/^ETK-1406-\d{6}$/);

    const cardView = await getPublicCardByToken(
      approved.card.verifyToken,
      'http://localhost:3000'
    );
    expect(cardView?.isValid).toBe(true);
    expect(cardView?.qrDataUrl.startsWith('data:image/png;base64,')).toBe(true);

    // بررسی ثبت پیامک و لاگ تغییرات
    const sms = await ctx.db.select().from(schema.smsLogs);
    expect(sms.length).toBeGreaterThanOrEqual(2);
    expect(sms.some((s) => s.templateKey === 'REGISTRATION_APPROVED_WITH_CARD')).toBe(true);

    // ایجاد دوره جدید ۱۴۰۷ و کپی تنظیمات از ۱۴۰۶ بدون حذف داده‌های ۱۴۰۶
    const cycle1407 = await createCycle({
      title: 'اعتکاف سال ۱۴۰۷',
      jalaliYear: 1407,
      startDateJalali: '1407/10/15',
      endDateJalali: '1407/10/17',
      registrationStartsAtJalali: '1407/10/01',
      registrationStartsTime: '08:00',
      registrationEndsAtJalali: '1407/10/12',
      registrationEndsTime: '23:59',
      isActive: true,
    });
    const copied = await copyCycleMosquesFromCycle(cycle1407.id, reg.registration.cycleId);
    expect(copied.copiedCount).toBe(5);

    // بازه ثبت‌نام ۱۴۰۷ هنوز نرسیده -> وضعیت باید NOT_STARTED باشد
    const winStatus = await getRegistrationWindowStatus(new Date('2026-12-06T12:00:00Z'));
    expect(winStatus.status).toBe('NOT_STARTED');

    // پرونده ثبت‌شده در ۱۴۰۶ همچنان دست‌نخورده موجود است
    const oldRegs = await ctx.db
      .select()
      .from(schema.registrations)
      .where(eq(schema.registrations.cycleId, reg.registration.cycleId));
    expect(oldRegs).toHaveLength(1);
  });
});
