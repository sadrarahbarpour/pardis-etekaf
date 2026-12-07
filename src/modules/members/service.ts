import crypto from 'node:crypto';
import { cookies } from 'next/headers';
import { and, desc, eq, gt, isNull, ne } from 'drizzle-orm';
import { getDb, schema } from '@/db';
import { AppError } from '@/lib/http';
import { calculateAgeAtDate, normalizeJalaliDateString, toAsciiDigits } from '@/lib/jalali';
import {
  isValidIranMobile,
  isValidIranNationalCode,
  normalizeIranMobile,
  normalizeNationalCode,
} from '@/lib/validation';
import { dispatchSms, getSmsProvider } from '@/modules/sms';

export const MEMBER_SESSION_COOKIE_NAME = 'pardis_member_session';
const OTP_TTL_MINUTES = 3;
const SESSION_TTL_DAYS = 7;
const MAX_OTP_ATTEMPTS = 5;

export interface MemberSessionContext {
  sessionId: string;
  memberId: string;
  mobile: string;
  fullName: string | null;
  firstName: string | null;
  lastName: string | null;
  nationalCode: string | null;
  birthDateJalali: string | null;
  gender: 'MALE' | 'FEMALE' | null;
  phaseId: string | null;
  phaseName: string | null;
  parentMobile: string | null;
  profileCompleted: boolean;
}

function hashValue(raw: string): string {
  const secret = process.env.SESSION_SECRET ?? 'dev-pardis-member-secret';
  return crypto.createHmac('sha256', secret).update(raw).digest('hex');
}

function getWebOtpDomain(): string {
  const baseUrl =
    process.env.APP_BASE_URL ||
    process.env.URL ||
    process.env.RENDER_EXTERNAL_URL ||
    (process.env.SPACE_HOST ? `https://${process.env.SPACE_HOST}` : 'http://localhost:3000');
  try {
    return new URL(baseUrl).hostname;
  } catch {
    return 'localhost';
  }
}

export async function requestMemberOtp(
  mobileInput: string,
  meta?: { ipAddress?: string | null }
) {
  const mobile = normalizeIranMobile(mobileInput);
  if (!isValidIranMobile(mobile)) {
    throw new AppError('شماره همراه باید ۱۱ رقم و با ۰۹ شروع شود.');
  }

  const db = getDb();

  // جلوگیری از ارسال مکرر زیر ۳۰ ثانیه (به جز در تست خودکار)
  if (process.env.NODE_ENV !== 'test') {
    const thirtySecondsAgo = new Date(Date.now() - 30 * 1000);
    const recent = await db
      .select({ id: schema.memberOtpCodes.id })
      .from(schema.memberOtpCodes)
      .where(
        and(
          eq(schema.memberOtpCodes.mobile, mobile),
          gt(schema.memberOtpCodes.createdAt, thirtySecondsAgo)
        )
      )
      .limit(1);
    if (recent[0]) {
      throw new AppError(
        'کد تأیید به‌تازگی برای شما ارسال شده است. لطفاً ۳۰ ثانیه صبر کنید.',
        429,
        'OTP_COOLDOWN'
      );
    }
  }

  const code = String(crypto.randomInt(100000, 999999));
  const codeHash = hashValue(`${mobile}:${code}`);
  const expiresAt = new Date(Date.now() + OTP_TTL_MINUTES * 60 * 1000);

  await db.insert(schema.memberOtpCodes).values({
    mobile,
    codeHash,
    expiresAt,
    ipAddress: meta?.ipAddress ?? null,
  });

  const domain = getWebOtpDomain();
  const smsBody = `کد ورود شما به سامانه جامع اعتکاف شهرستان پردیس: ${code}\n\n@${domain} #${code}`;

  await dispatchSms({
    recipientMobile: mobile,
    templateKey: 'MEMBER_LOGIN_OTP',
    messageBody: smsBody,
  });

  const isSandbox = getSmsProvider().name === 'sandbox';

  return {
    mobile,
    expiresInSeconds: OTP_TTL_MINUTES * 60,
    isSandbox,
    // فقط در حالت تستی (sandbox) برای سهولت آزمایش روی localhost برگردانده می‌شود
    debugOtpCode: isSandbox ? code : undefined,
  };
}

export async function createMemberSessionRecord(
  memberId: string,
  meta?: { ipAddress?: string | null; userAgent?: string | null }
) {
  const db = getDb();
  const rawToken = crypto.randomBytes(32).toString('base64url');
  const tokenHash = hashValue(rawToken);
  const expiresAt = new Date(Date.now() + SESSION_TTL_DAYS * 24 * 60 * 60 * 1000);

  await db.insert(schema.memberSessions).values({
    memberId,
    tokenHash,
    ipAddress: meta?.ipAddress ?? null,
    userAgent: meta?.userAgent ?? null,
    expiresAt,
  });

  return { rawToken, expiresAt };
}

export async function setMemberSessionCookie(rawToken: string, expiresAt: Date): Promise<void> {
  const cookieStore = await cookies();
  const isHttps =
    process.env.COOKIE_SECURE === 'true' ||
    Boolean(process.env.SPACE_HOST) ||
    (process.env.APP_BASE_URL ?? process.env.URL ?? '').startsWith('https://');
  const sameSite =
    (process.env.COOKIE_SAMESITE === 'none' || Boolean(process.env.SPACE_HOST)) && isHttps
      ? 'none'
      : 'lax';
  cookieStore.set(MEMBER_SESSION_COOKIE_NAME, rawToken, {
    httpOnly: true,
    sameSite,
    secure: isHttps,
    path: '/',
    expires: expiresAt,
  });
}

export async function clearMemberSessionCookie(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(MEMBER_SESSION_COOKIE_NAME);
}

export async function verifyMemberOtp(
  mobileInput: string,
  codeInput: string,
  meta?: { ipAddress?: string | null; userAgent?: string | null }
) {
  const mobile = normalizeIranMobile(mobileInput);
  const code = toAsciiDigits(codeInput).trim();

  if (!isValidIranMobile(mobile)) {
    throw new AppError('شماره همراه معتبر نیست.');
  }
  if (!/^\d{6}$/.test(code)) {
    throw new AppError('کد تأیید باید ۶ رقم باشد.');
  }

  const db = getDb();
  const now = new Date();

  const [otpRow] = await db
    .select()
    .from(schema.memberOtpCodes)
    .where(
      and(
        eq(schema.memberOtpCodes.mobile, mobile),
        isNull(schema.memberOtpCodes.consumedAt),
        gt(schema.memberOtpCodes.expiresAt, now)
      )
    )
    .orderBy(desc(schema.memberOtpCodes.createdAt))
    .limit(1);

  if (!otpRow) {
    throw new AppError(
      'کد تأیید منقضی شده یا نامعتبر است. لطفاً درخواست کد جدید دهید.',
      400,
      'OTP_EXPIRED_OR_INVALID'
    );
  }

  if (otpRow.attempts >= MAX_OTP_ATTEMPTS) {
    throw new AppError(
      'تعداد تلاش‌های اشتباه بیش از حد مجاز است. لطفاً کد جدید درخواست کنید.',
      429,
      'OTP_MAX_ATTEMPTS'
    );
  }

  const expectedHash = hashValue(`${mobile}:${code}`);
  const bufExpected = Buffer.from(expectedHash, 'hex');
  const bufActual = Buffer.from(otpRow.codeHash, 'hex');
  const matched =
    bufExpected.length === bufActual.length && crypto.timingSafeEqual(bufExpected, bufActual);

  if (!matched) {
    await db
      .update(schema.memberOtpCodes)
      .set({ attempts: otpRow.attempts + 1 })
      .where(eq(schema.memberOtpCodes.id, otpRow.id));
    throw new AppError('کد تأیید واردشده نادرست است.', 400, 'OTP_MISMATCH');
  }

  const member = await db.transaction(async (tx) => {
    await tx
      .update(schema.memberOtpCodes)
      .set({ consumedAt: now })
      .where(eq(schema.memberOtpCodes.id, otpRow.id));

    const [existingMember] = await tx
      .select()
      .from(schema.members)
      .where(eq(schema.members.mobile, mobile))
      .limit(1);

    if (existingMember) {
      if (!existingMember.isActive) {
        throw new AppError('حساب کاربری شما غیرفعال شده است.', 403, 'MEMBER_DISABLED');
      }
      const [updated] = await tx
        .update(schema.members)
        .set({ lastLoginAt: now, updatedAt: now })
        .where(eq(schema.members.id, existingMember.id))
        .returning();
      return updated;
    }

    const [created] = await tx
      .insert(schema.members)
      .values({
        mobile,
        isActive: true,
        lastLoginAt: now,
      })
      .returning();
    return created;
  });

  const { rawToken, expiresAt } = await createMemberSessionRecord(member.id, meta);

  return {
    member,
    rawToken,
    expiresAt,
  };
}

export async function getMemberSessionFromToken(
  rawToken: string | undefined
): Promise<MemberSessionContext | null> {
  if (!rawToken) return null;
  const db = getDb();
  const tokenHash = hashValue(rawToken);
  const now = new Date();

  const [row] = await db
    .select({
      sessionId: schema.memberSessions.id,
      memberId: schema.members.id,
      mobile: schema.members.mobile,
      fullName: schema.members.fullName,
      firstName: schema.members.firstName,
      lastName: schema.members.lastName,
      nationalCode: schema.members.nationalCode,
      birthDateJalali: schema.members.birthDateJalali,
      gender: schema.members.gender,
      phaseId: schema.members.phaseId,
      phaseName: schema.pardisPhases.name,
      parentMobile: schema.members.parentMobile,
      profileCompleted: schema.members.profileCompleted,
      isActive: schema.members.isActive,
    })
    .from(schema.memberSessions)
    .innerJoin(schema.members, eq(schema.memberSessions.memberId, schema.members.id))
    .leftJoin(schema.pardisPhases, eq(schema.members.phaseId, schema.pardisPhases.id))
    .where(
      and(
        eq(schema.memberSessions.tokenHash, tokenHash),
        gt(schema.memberSessions.expiresAt, now)
      )
    )
    .limit(1);

  if (!row || !row.isActive) return null;

  return {
    sessionId: row.sessionId,
    memberId: row.memberId,
    mobile: row.mobile,
    fullName: row.fullName,
    firstName: row.firstName,
    lastName: row.lastName,
    nationalCode: row.nationalCode,
    birthDateJalali: row.birthDateJalali,
    gender: row.gender,
    phaseId: row.phaseId,
    phaseName: row.phaseName ?? null,
    parentMobile: row.parentMobile,
    profileCompleted: row.profileCompleted,
  };
}

export async function getCurrentMemberSession(): Promise<MemberSessionContext | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(MEMBER_SESSION_COOKIE_NAME)?.value;
  return getMemberSessionFromToken(token);
}

export async function requireMemberAuth(): Promise<MemberSessionContext> {
  const session = await getCurrentMemberSession();
  if (!session) {
    throw new AppError(
      'برای ثبت‌نام اعتکاف ابتدا باید با شماره همراه خود وارد حساب کاربری شوید.',
      401,
      'MEMBER_UNAUTHORIZED'
    );
  }
  return session;
}

export async function revokeMemberSessionByToken(rawToken: string): Promise<void> {
  const db = getDb();
  const tokenHash = hashValue(rawToken);
  await db.delete(schema.memberSessions).where(eq(schema.memberSessions.tokenHash, tokenHash));
}

export interface UpdateMemberProfileInput {
  firstName: string;
  lastName: string;
  nationalCode: string;
  birthDateJalali: string;
  gender: 'MALE' | 'FEMALE';
  phaseId: string;
  parentMobile?: string | null;
}

export async function updateMemberProfile(
  memberId: string,
  input: UpdateMemberProfileInput
) {
  const db = getDb();
  const firstName = input.firstName.trim();
  const lastName = input.lastName.trim();
  if (firstName.length < 2 || lastName.length < 2) {
    throw new AppError('لطفاً نام و نام خانوادگی را به‌طور کامل وارد کنید.');
  }

  const nationalCode = normalizeNationalCode(input.nationalCode);
  if (!isValidIranNationalCode(nationalCode)) {
    throw new AppError('کد ملی ۱۰ رقمی واردشده معتبر نیست.');
  }

  const birthDateJalali = normalizeJalaliDateString(input.birthDateJalali);
  const [activeCycle] = await db
    .select({ startDate: schema.cycles.startDate })
    .from(schema.cycles)
    .where(eq(schema.cycles.isActive, true))
    .limit(1);

  const computedAge = calculateAgeAtDate(
    birthDateJalali,
    activeCycle?.startDate ?? new Date()
  );
  if (computedAge < 4 || computedAge > 110) {
    throw new AppError('تاریخ تولد واردشده معتبر نیست.');
  }

  const [phase] = await db
    .select({ id: schema.pardisPhases.id, name: schema.pardisPhases.name })
    .from(schema.pardisPhases)
    .where(and(eq(schema.pardisPhases.id, input.phaseId), eq(schema.pardisPhases.isActive, true)))
    .limit(1);
  if (!phase) {
    throw new AppError('فاز محل سکونت انتخاب‌شده معتبر نیست.');
  }

  let parentMobile: string | null = null;
  if (input.parentMobile && input.parentMobile.trim()) {
    parentMobile = normalizeIranMobile(input.parentMobile);
    if (!isValidIranMobile(parentMobile)) {
      throw new AppError('شماره تماس ولی باید ۱۱ رقم و با ۰۹ شروع شود.');
    }
  }
  if (computedAge < 18 && !parentMobile) {
    throw new AppError('برای افراد زیر ۱۸ سال وارد کردن شماره تماس ولی الزامی است.');
  }

  const [duplicateMember] = await db
    .select({ id: schema.members.id })
    .from(schema.members)
    .where(and(eq(schema.members.nationalCode, nationalCode), ne(schema.members.id, memberId)))
    .limit(1);
  if (duplicateMember) {
    throw new AppError(
      'این کد ملی قبلاً به نام حساب کاربری دیگری در سامانه ثبت شده است.',
      409,
      'MEMBER_DUPLICATE_NATIONAL_CODE'
    );
  }

  const fullName = `${firstName} ${lastName}`;
  const [updated] = await db
    .update(schema.members)
    .set({
      firstName,
      lastName,
      fullName,
      nationalCode,
      birthDateJalali,
      gender: input.gender,
      phaseId: phase.id,
      parentMobile,
      profileCompleted: true,
      updatedAt: new Date(),
    })
    .where(eq(schema.members.id, memberId))
    .returning();

  if (!updated) {
    throw new AppError('حساب کاربری یافت نشد.', 404, 'MEMBER_NOT_FOUND');
  }

  return {
    ...updated,
    phaseName: phase.name,
  };
}

export async function listMemberRegistrations(memberId: string) {
  const db = getDb();
  return db
    .select({
      id: schema.registrations.id,
      firstName: schema.registrations.firstName,
      lastName: schema.registrations.lastName,
      nationalCode: schema.registrations.nationalCode,
      computedAge: schema.registrations.computedAge,
      mobile: schema.registrations.mobile,
      status: schema.registrations.status,
      statusReason: schema.registrations.statusReason,
      feeSnapshotToman: schema.registrations.feeSnapshotToman,
      paymentMethod: schema.registrations.paymentMethod,
      paymentStatus: schema.registrations.paymentStatus,
      paymentReference: schema.registrations.paymentReference,
      paymentRejectReason: schema.registrations.paymentRejectReason,
      familyRole: schema.registrations.familyRole,
      createdAt: schema.registrations.createdAt,
      mosqueName: schema.mosques.name,
      mosqueAddress: schema.mosques.address,
      cycleTitle: schema.cycles.title,
      programType: schema.cycleMosques.programType,
      cardVerifyToken: schema.issuedCards.verifyToken,
      cardNumber: schema.issuedCards.cardNumber,
      cardStatus: schema.issuedCards.status,
    })
    .from(schema.registrations)
    .innerJoin(schema.mosques, eq(schema.registrations.mosqueId, schema.mosques.id))
    .innerJoin(schema.cycles, eq(schema.registrations.cycleId, schema.cycles.id))
    .innerJoin(schema.cycleMosques, eq(schema.registrations.cycleMosqueId, schema.cycleMosques.id))
    .leftJoin(
      schema.issuedCards,
      and(
        eq(schema.issuedCards.registrationId, schema.registrations.id),
        eq(schema.issuedCards.status, 'ACTIVE')
      )
    )
    .where(
      and(eq(schema.registrations.memberId, memberId), isNull(schema.registrations.deletedAt))
    )
    .orderBy(desc(schema.registrations.createdAt));
}

export async function listMemberServantRequests(mobile: string) {
  const db = getDb();
  return db
    .select({
      id: schema.servants.id,
      firstName: schema.servants.firstName,
      lastName: schema.servants.lastName,
      roleTitle: schema.servants.roleTitle,
      status: schema.servants.status,
      statusReason: schema.servants.statusReason,
      createdAt: schema.servants.createdAt,
      mosqueName: schema.mosques.name,
      cycleTitle: schema.cycles.title,
      cardVerifyToken: schema.issuedCards.verifyToken,
      cardNumber: schema.issuedCards.cardNumber,
      cardStatus: schema.issuedCards.status,
    })
    .from(schema.servants)
    .innerJoin(schema.mosques, eq(schema.servants.mosqueId, schema.mosques.id))
    .innerJoin(schema.cycles, eq(schema.servants.cycleId, schema.cycles.id))
    .leftJoin(
      schema.issuedCards,
      and(
        eq(schema.issuedCards.servantId, schema.servants.id),
        eq(schema.issuedCards.status, 'ACTIVE')
      )
    )
    .where(and(eq(schema.servants.mobile, mobile), isNull(schema.servants.deletedAt)))
    .orderBy(desc(schema.servants.createdAt));
}
