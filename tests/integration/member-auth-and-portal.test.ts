import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { eq } from 'drizzle-orm';
import { schema } from '@/db';
import type { SessionContext } from '@/modules/auth/session';
import {
  getMemberSessionFromToken,
  listMemberRegistrations,
  listMemberServantRequests,
  requestMemberOtp,
  updateMemberProfile,
  verifyMemberOtp,
} from '@/modules/members/service';
import { approveRegistration, createPublicRegistration } from '@/modules/registrations/service';
import { createServantRegistration } from '@/modules/servants/service';
import { createTestDatabase } from '../helpers/test-db';

describe('ثبت‌نام و ورود کاربر، تکمیل پروفایل یک‌باره و مدیریت ثبت‌نام‌های اعتکاف', () => {
  let ctx: Awaited<ReturnType<typeof createTestDatabase>>;

  beforeEach(async () => {
    ctx = await createTestDatabase();
  });

  afterEach(async () => {
    await ctx.cleanup();
  });

  it('ورود با OTP، تکمیل پروفایل فردی، منع کد ملی تکراری، ثبت‌نام خودکار مسجد و نمایش کارت', async () => {
    const otpReq = await requestMemberOtp('09123456789');
    expect(otpReq.isSandbox).toBe(true);
    expect(otpReq.debugOtpCode).toMatch(/^\d{6}$/);

    // کد غلط رد می‌شود
    await expect(verifyMemberOtp('09123456789', '000000')).rejects.toMatchObject({
      code: 'OTP_MISMATCH',
    });

    // کد صحیح حساب کاربری با پروفایل تکمیل‌نشده می‌سازد
    const verified = await verifyMemberOtp('09123456789', otpReq.debugOtpCode!);
    expect(verified.member.mobile).toBe('09123456789');
    expect(verified.member.profileCompleted).toBe(false);

    // کد مصرف‌شده دوباره قابل استفاده نیست
    await expect(verifyMemberOtp('09123456789', otpReq.debugOtpCode!)).rejects.toMatchObject({
      code: 'OTP_EXPIRED_OR_INVALID',
    });

    const [phase] = await ctx.db.select().from(schema.pardisPhases).limit(1);
    const [studentBoys] = await ctx.db
      .select()
      .from(schema.cycleMosques)
      .where(eq(schema.cycleMosques.programType, 'STUDENT_BOYS'))
      .limit(1);
    const [mosque] = await ctx.db.select().from(schema.mosques).limit(1);
    const [superUser] = await ctx.db
      .select()
      .from(schema.users)
      .where(eq(schema.users.username, 'admin'))
      .limit(1);

    // فرد زیر ۱۸ سال بدون شماره ولی رد می‌شود
    await expect(
      updateMemberProfile(verified.member.id, {
        firstName: 'پارسا',
        lastName: 'اکبری',
        nationalCode: '0010350829',
        birthDateJalali: '1391/01/01',
        gender: 'MALE',
        phaseId: phase.id,
      })
    ).rejects.toThrow(/ولی/);

    // تکمیل پروفایل فردی (فقط یک بار)
    const updatedProfile = await updateMemberProfile(verified.member.id, {
      firstName: 'پارسا',
      lastName: 'اکبری',
      nationalCode: '0010350829',
      birthDateJalali: '1391/01/01',
      gender: 'MALE',
      phaseId: phase.id,
      parentMobile: '09120001100',
    });
    expect(updatedProfile.profileCompleted).toBe(true);
    expect(updatedProfile.phaseName).toBe(phase.name);

    const hydratedSession = await getMemberSessionFromToken(verified.rawToken);
    expect(hydratedSession?.profileCompleted).toBe(true);
    expect(hydratedSession?.firstName).toBe('پارسا');
    expect(hydratedSession?.nationalCode).toBe('0010350829');
    expect(hydratedSession?.phaseId).toBe(phase.id);

    // جلوگیری از ثبت کد ملی تکراری در حساب کاربری دوم
    const secondOtp = await requestMemberOtp('09129998877');
    const secondMember = await verifyMemberOtp('09129998877', secondOtp.debugOtpCode!);
    await expect(
      updateMemberProfile(secondMember.member.id, {
        firstName: 'حسین',
        lastName: 'اکبری',
        nationalCode: '0010350829',
        birthDateJalali: '1380/02/02',
        gender: 'MALE',
        phaseId: phase.id,
      })
    ).rejects.toMatchObject({ code: 'MEMBER_DUPLICATE_NATIONAL_CODE' });

    // ثبت‌نام مسجد برای خود کاربر از روی پروفایل ذخیره‌شده
    const reg = await createPublicRegistration({
      memberId: hydratedSession!.memberId,
      firstName: hydratedSession!.firstName!,
      lastName: hydratedSession!.lastName!,
      nationalCode: hydratedSession!.nationalCode!,
      birthDateJalali: hydratedSession!.birthDateJalali!,
      gender: hydratedSession!.gender!,
      mobile: hydratedSession!.mobile,
      parentMobile: hydratedSession!.parentMobile,
      phaseId: hydratedSession!.phaseId!,
      cycleMosqueId: studentBoys.id,
    });

    // مشاهده وضعیت در پنل کاربری: در انتظار بررسی
    const listBefore = await listMemberRegistrations(verified.member.id);
    expect(listBefore).toHaveLength(1);
    expect(listBefore[0].status).toBe('PENDING');
    expect(listBefore[0].cardVerifyToken).toBeNull();

    // تأیید توسط مدیر
    const superSession: SessionContext = {
      sessionId: 's-super',
      userId: superUser.id,
      fullName: superUser.fullName,
      username: superUser.username,
      role: 'SUPER_ADMIN',
      mosqueIds: [],
      mosques: [],
    };
    await approveRegistration(reg.registration.id, superSession, 'http://localhost:3000');

    // مشاهده وضعیت به‌روزشده در پنل کاربری: تأییدشده همراه با لینک کارت
    const listAfter = await listMemberRegistrations(verified.member.id);
    expect(listAfter[0].status).toBe('APPROVED');
    expect(listAfter[0].cardNumber).toMatch(/^ETK-1406-\d{6}$/);
    expect(listAfter[0].cardVerifyToken).toBeTruthy();

    // بررسی نمایش درخواست خادمی مرتبط با شماره همراه کاربر
    await createServantRegistration({
      firstName: 'پارسا',
      lastName: 'اکبری',
      nationalCode: '0499370899',
      gender: 'MALE',
      mobile: verified.member.mobile,
      mosqueId: mosque.id,
      roleTitle: 'انتظامات',
    });
    const servantList = await listMemberServantRequests(verified.member.mobile);
    expect(servantList).toHaveLength(1);
    expect(servantList[0].roleTitle).toBe('انتظامات');
    expect(servantList[0].status).toBe('PENDING');
  });
});
