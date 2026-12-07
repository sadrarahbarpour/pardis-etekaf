import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { eq } from 'drizzle-orm';
import { schema } from '@/db';
import type { SessionContext } from '@/modules/auth/session';
import { getPublicCardByToken } from '@/modules/cards/service';
import { createCycle, deleteCycle, updateCycle } from '@/modules/cycles/service';
import { requestMemberOtp, verifyMemberOtp } from '@/modules/members/service';
import { createMosque, deleteMosque, updateMosque } from '@/modules/mosques/service';
import {
  approveRegistration,
  createPublicRegistration,
  resubmitMemberPaymentReceipt,
  transferRegistrationMosque,
  verifyOrRejectRegistrationPayment,
} from '@/modules/registrations/service';
import { createTestDatabase } from '../helpers/test-db';

const SAMPLE_RECEIPT = 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/';

describe('فرآیند پرداخت (کارت‌به‌کارت / درب مسجد)، انتقال معتکف و ویرایش/حذف دوره و مسجد', () => {
  let ctx: Awaited<ReturnType<typeof createTestDatabase>>;

  beforeEach(async () => {
    ctx = await createTestDatabase();
  });

  afterEach(async () => {
    await ctx.cleanup();
  });

  it('رسید کارت‌به‌کارت پیش از تأیید مدیر مانع صدور کارت می‌شود و پرداخت درب مسجد از این مرحله معاف است', async () => {
    const [phase] = await ctx.db.select().from(schema.pardisPhases).limit(1);
    const [menMosque] = await ctx.db
      .select()
      .from(schema.cycleMosques)
      .where(eq(schema.cycleMosques.programType, 'PUBLIC_MEN'))
      .limit(1);
    const [superUser] = await ctx.db
      .select()
      .from(schema.users)
      .where(eq(schema.users.username, 'admin'))
      .limit(1);

    const superSession: SessionContext = {
      sessionId: 's-super',
      userId: superUser.id,
      fullName: superUser.fullName,
      username: superUser.username,
      role: 'SUPER_ADMIN',
      mosqueIds: [],
      mosques: [],
    };

    const otp = await requestMemberOtp('09121112233');
    const memberAuth = await verifyMemberOtp('09121112233', otp.debugOtpCode!);

    // کارت‌به‌کارت بدون تصویر رسید رد می‌شود
    await expect(
      createPublicRegistration({
        memberId: memberAuth.member.id,
        firstName: 'محمد',
        lastName: 'رضایی',
        nationalCode: '0010350829',
        birthDateJalali: '1375/05/10',
        gender: 'MALE',
        mobile: '09121112233',
        phaseId: phase.id,
        cycleMosqueId: menMosque.id,
        paymentMethod: 'CARD_TO_CARD',
      })
    ).rejects.toThrow(/رسید/);

    // کارت‌به‌کارت همراه با رسید
    const cardReg = await createPublicRegistration({
      memberId: memberAuth.member.id,
      firstName: 'محمد',
      lastName: 'رضایی',
      nationalCode: '0010350829',
      birthDateJalali: '1375/05/10',
      gender: 'MALE',
      mobile: '09121112233',
      phaseId: phase.id,
      cycleMosqueId: menMosque.id,
      paymentMethod: 'CARD_TO_CARD',
      paymentReceiptData: SAMPLE_RECEIPT,
      paymentReference: '998877',
    });
    expect(cardReg.registration.paymentStatus).toBe('RECEIPT_SUBMITTED');

    // تأیید ثبت‌نام پیش از بررسی رسید باید خطا بدهد
    await expect(
      approveRegistration(cardReg.registration.id, superSession, 'http://localhost:3000')
    ).rejects.toMatchObject({ code: 'PAYMENT_NOT_VERIFIED' });

    // رد رسید و ارسال مجدد توسط کاربر
    const rejectedPay = await verifyOrRejectRegistrationPayment(
      cardReg.registration.id,
      'REJECT',
      'رسید ناخواناست',
      superSession
    );
    expect(rejectedPay.paymentStatus).toBe('RECEIPT_REJECTED');

    const resubmitted = await resubmitMemberPaymentReceipt(
      cardReg.registration.id,
      memberAuth.member.id,
      SAMPLE_RECEIPT,
      '445566'
    );
    expect(resubmitted.paymentStatus).toBe('RECEIPT_SUBMITTED');

    // تأیید واریزی و سپس تأیید نهایی ثبت‌نام
    await verifyOrRejectRegistrationPayment(cardReg.registration.id, 'VERIFY', null, superSession);
    const approvedCardReg = await approveRegistration(
      cardReg.registration.id,
      superSession,
      'http://localhost:3000'
    );
    const paidCardView = await getPublicCardByToken(
      approvedCardReg.card.verifyToken,
      'http://localhost:3000'
    );
    expect(paidCardView?.paymentStatus).toBe('PAID');
    expect(paidCardView?.feeSnapshotToman).toBe(menMosque.feeToman);

    // ثبت‌نام با گزینه پرداخت درب مسجد بدون نیاز به تأیید واریزی تأیید می‌شود و وضعیت روی کارت می‌آید
    const doorReg = await createPublicRegistration({
      firstName: 'رضا',
      lastName: 'کریمی',
      nationalCode: '0499370899',
      birthDateJalali: '1376/02/15',
      gender: 'MALE',
      mobile: '09125556677',
      phaseId: phase.id,
      cycleMosqueId: menMosque.id,
      paymentMethod: 'AT_MOSQUE',
    });
    expect(doorReg.registration.paymentStatus).toBe('PAY_AT_MOSQUE');

    const approvedDoor = await approveRegistration(
      doorReg.registration.id,
      superSession,
      'http://localhost:3000'
    );
    const doorCardView = await getPublicCardByToken(
      approvedDoor.card.verifyToken,
      'http://localhost:3000'
    );
    expect(doorCardView?.paymentStatus).toBe('PAY_AT_MOSQUE');
    expect(doorCardView?.feeSnapshotToman).toBe(menMosque.feeToman);
  });

  it('سوپر ادمین می‌تواند مسجد و دوره را ویرایش/حذف و معتکف را به مسجد دیگر منتقل کند', async () => {
    const [activeCycle] = await ctx.db
      .select()
      .from(schema.cycles)
      .where(eq(schema.cycles.isActive, true))
      .limit(1);
    const [phase] = await ctx.db.select().from(schema.pardisPhases).limit(1);
    const [boysMosque] = await ctx.db
      .select()
      .from(schema.cycleMosques)
      .where(eq(schema.cycleMosques.programType, 'STUDENT_BOYS'))
      .limit(1);
    const [menMosque] = await ctx.db
      .select()
      .from(schema.cycleMosques)
      .where(eq(schema.cycleMosques.programType, 'PUBLIC_MEN'))
      .limit(1);
    const [superUser] = await ctx.db
      .select()
      .from(schema.users)
      .where(eq(schema.users.username, 'admin'))
      .limit(1);

    const superSession: SessionContext = {
      sessionId: 's-super',
      userId: superUser.id,
      fullName: superUser.fullName,
      username: superUser.username,
      role: 'SUPER_ADMIN',
      mosqueIds: [],
      mosques: [],
    };

    // ایجاد، ویرایش و حذف مسجد خالی
    const m = await createMosque({ name: 'مسجد موقت', address: 'پردیس فاز ۵' });
    const updatedM = await updateMosque(m.id, { name: 'مسجد ویرایش‌شده' });
    expect(updatedM.name).toBe('مسجد ویرایش‌شده');
    await deleteMosque(m.id);

    // مسجد دارای برنامه/ثبت‌نام یا دوره فعال با ثبت‌نام قابل حذف نیست، اما دوره خالی قابل ویرایش و حذف است
    const emptyCycle = await createCycle({
      title: 'دوره آزمایشی ۱۴۰۹',
      jalaliYear: 1409,
      startDateJalali: '1409/10/13',
      endDateJalali: '1409/10/15',
      registrationStartsAtJalali: '1409/09/20',
      registrationEndsAtJalali: '1409/10/10',
      isActive: false,
    });
    const editedCycle = await updateCycle(emptyCycle.id, { title: 'دوره اصلاح‌شده ۱۴۰۹' });
    expect(editedCycle.title).toBe('دوره اصلاح‌شده ۱۴۰۹');
    await deleteCycle(emptyCycle.id);

    // ثبت‌نام در یک مسجد و انتقال توسط سوپر ادمین به مسجد دیگر
    const reg = await createPublicRegistration({
      firstName: 'مهدی',
      lastName: 'حسینی',
      nationalCode: '0010350829',
      birthDateJalali: '1390/01/01',
      gender: 'MALE',
      mobile: '09123334455',
      parentMobile: '09120001100',
      phaseId: phase.id,
      cycleMosqueId: boysMosque.id,
      paymentMethod: 'AT_MOSQUE',
    });
    const approved = await approveRegistration(
      reg.registration.id,
      superSession,
      'http://localhost:3000'
    );

    await expect(
      deleteCycle(activeCycle.id)
    ).rejects.toMatchObject({ code: 'CYCLE_HAS_REGISTRATIONS' });

    const transferRes = await transferRegistrationMosque(
      reg.registration.id,
      menMosque.id,
      superSession
    );
    expect(transferRes.registration.cycleMosqueId).toBe(menMosque.id);
    expect(transferRes.newCard?.verifyToken).toBeTruthy();
    expect(transferRes.newCard?.verifyToken).not.toBe(approved.card.verifyToken);

    // کارت قدیمی باید ابطال شده باشد
    const oldCard = await getPublicCardByToken(
      approved.card.verifyToken,
      'http://localhost:3000'
    );
    expect(oldCard?.isValid).toBe(false);
  });
});
