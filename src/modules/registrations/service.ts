import crypto from 'node:crypto';
import { and, desc, eq, ilike, inArray, isNull, or, sql } from 'drizzle-orm';
import { getDb, schema } from '@/db';
import { AppError } from '@/lib/http';
import {
  calculateAgeAtDate,
  jalaliToGregorian,
  normalizeJalaliDateString,
  toAsciiDigits,
  toPersianDigits,
} from '@/lib/jalali';
import {
  isValidIranMobile,
  isValidIranNationalCode,
  normalizeIranMobile,
  normalizeNationalCode,
} from '@/lib/validation';
import { getActiveCycle } from '@/modules/cycles/service';
import { getOccupiedCountForCycleMosque } from '@/modules/mosques/service';
import { getSystemSettings } from '@/modules/settings/service';
import { issueCardForRegistration } from '@/modules/cards/service';
import { dispatchSms } from '@/modules/sms';
import { assertMosqueAccess, getAuthorizedMosqueIds } from '@/modules/auth/guards';
import type { SessionContext } from '@/modules/auth/session';
import { logAudit } from '@/modules/auth/audit';

export function isGenderEligible(
  userGender: 'MALE' | 'FEMALE',
  acceptedGender: 'MALE' | 'FEMALE' | 'BOTH'
): boolean {
  if (acceptedGender === 'BOTH') return true;
  return userGender === acceptedGender;
}

export async function getRegistrationWindowStatus(now = new Date()) {
  const activeCycle = await getActiveCycle();
  if (!activeCycle) {
    return {
      status: 'NO_ACTIVE_CYCLE' as const,
      message: 'در حال حاضر هیچ دوره فعالی برای ثبت‌نام اعتکاف تعریف نشده است.',
      cycle: null,
    };
  }

  if (now < activeCycle.registrationStartsAt) {
    return {
      status: 'NOT_STARTED' as const,
      message: 'مهلت ثبت‌نام این دوره هنوز آغاز نشده است.',
      cycle: activeCycle,
    };
  }

  if (now > activeCycle.registrationEndsAt) {
    return {
      status: 'ENDED' as const,
      message: 'مهلت ثبت‌نام این دوره به پایان رسیده است.',
      cycle: activeCycle,
    };
  }

  return {
    status: 'OPEN' as const,
    message: 'ثبت‌نام فعال است.',
    cycle: activeCycle,
  };
}

export async function getEligibleMosquesForApplicant(input: {
  gender: 'MALE' | 'FEMALE';
  birthDateJalali: string;
}) {
  const windowStatus = await getRegistrationWindowStatus();
  if (windowStatus.status !== 'OPEN' || !windowStatus.cycle) {
    throw new AppError(windowStatus.message, 400, windowStatus.status);
  }

  const cycle = windowStatus.cycle;
  const normalizedBirth = normalizeJalaliDateString(input.birthDateJalali);
  const age = calculateAgeAtDate(normalizedBirth, cycle.startDate);
  if (age < 1 || age > 110) {
    throw new AppError('تاریخ تولد واردشده معتبر نیست.');
  }

  const settings = await getSystemSettings();
  const db = getDb();

  const programRows = await db
    .select({
      id: schema.cycleMosques.id,
      mosqueId: schema.cycleMosques.mosqueId,
      mosqueName: schema.mosques.name,
      mosqueAddress: schema.mosques.address,
      mosquePhone: schema.mosques.phone,
      programType: schema.cycleMosques.programType,
      titleSuffix: schema.cycleMosques.titleSuffix,
      acceptedGender: schema.cycleMosques.acceptedGender,
      minAge: schema.cycleMosques.minAge,
      maxAge: schema.cycleMosques.maxAge,
      capacity: schema.cycleMosques.capacity,
      feeToman: schema.cycleMosques.feeToman,
      description: schema.cycleMosques.description,
    })
    .from(schema.cycleMosques)
    .innerJoin(schema.mosques, eq(schema.cycleMosques.mosqueId, schema.mosques.id))
    .where(
      and(
        eq(schema.cycleMosques.cycleId, cycle.id),
        eq(schema.cycleMosques.isActive, true),
        eq(schema.mosques.isActive, true)
      )
    );

  // شمارش اشغال‌شده‌ها
  const occupiedRows = await db
    .select({
      cycleMosqueId: schema.registrations.cycleMosqueId,
      status: schema.registrations.status,
      cnt: sql<number>`count(*)::int`,
    })
    .from(schema.registrations)
    .where(and(eq(schema.registrations.cycleId, cycle.id), isNull(schema.registrations.deletedAt)))
    .groupBy(schema.registrations.cycleMosqueId, schema.registrations.status);

  const countMap = new Map<string, number>();
  for (const r of occupiedRows) {
    const prev = countMap.get(r.cycleMosqueId) ?? 0;
    if (settings.capacityMode === 'APPROVED_ONLY') {
      if (r.status === 'APPROVED') countMap.set(r.cycleMosqueId, prev + r.cnt);
    } else {
      if (r.status === 'PENDING' || r.status === 'APPROVED') {
        countMap.set(r.cycleMosqueId, prev + r.cnt);
      }
    }
  }

  const eligible = programRows
    .filter((p) => {
      if (!isGenderEligible(input.gender, p.acceptedGender)) return false;
      // برای برنامه‌های مادر و فرزند / پدر و فرزند: اگر محدوده سنی تعریف شده باشد، والد یا فرزند در بازه کلی یا والد بالای ۱۸ سال پذیرفته می‌شود
      if (p.programType === 'MOTHER_CHILD' || p.programType === 'FATHER_CHILD') {
        const isParentAge = age >= 18;
        const isChildInRange = age >= p.minAge && age <= p.maxAge;
        return isParentAge || isChildInRange;
      }
      return age >= p.minAge && age <= p.maxAge;
    })
    .map((p) => {
      const occupied = countMap.get(p.id) ?? 0;
      const remainingCapacity = Math.max(0, p.capacity - occupied);
      return {
        ...p,
        occupiedCount: occupied,
        remainingCapacity,
        isFull: remainingCapacity <= 0,
      };
    });

  return {
    cycle: {
      id: cycle.id,
      title: cycle.title,
      jalaliYear: cycle.jalaliYear,
      startDate: cycle.startDate,
      endDate: cycle.endDate,
    },
    computedAge: age,
    requiresParentMobile: age < 18,
    eligibleMosques: eligible,
  };
}

export interface PublicRegistrationInput {
  memberId?: string | null;
  firstName: string;
  lastName: string;
  nationalCode: string;
  birthDateJalali: string;
  gender: 'MALE' | 'FEMALE';
  mobile: string;
  phaseId: string;
  parentMobile?: string | null;
  cycleMosqueId: string;
  photoPath?: string | null;
  familyRole?: 'PARENT' | 'CHILD' | null;
  parentNationalCode?: string | null;
  familyGroupId?: string | null;
}

function generateTrackingCode(jalaliYear: number): string {
  const rand = crypto.randomInt(100000, 999999);
  return `${jalaliYear}-${rand}`;
}

export async function createPublicRegistration(
  input: PublicRegistrationInput,
  options?: { allowDuplicateOverride?: boolean; bypassWindowCheck?: boolean; actorSession?: SessionContext }
) {
  const now = new Date();
  const activeCycle = await getActiveCycle();
  if (!activeCycle) {
    throw new AppError('هیچ دوره فعالی برای ثبت‌نام وجود ندارد.', 400, 'NO_ACTIVE_CYCLE');
  }

  if (!options?.bypassWindowCheck) {
    if (now < activeCycle.registrationStartsAt) {
      throw new AppError('زمان ثبت‌نام هنوز آغاز نشده است.', 400, 'NOT_STARTED');
    }
    if (now > activeCycle.registrationEndsAt) {
      throw new AppError('مهلت ثبت‌نام به پایان رسیده است.', 400, 'ENDED');
    }
  }

  const firstName = input.firstName.trim();
  const lastName = input.lastName.trim();
  if (firstName.length < 2 || lastName.length < 2) {
    throw new AppError('نام و نام خانوادگی باید حداقل ۲ حرف داشته باشد.');
  }

  const nationalCode = normalizeNationalCode(input.nationalCode);
  if (!isValidIranNationalCode(nationalCode)) {
    throw new AppError('کد ملی واردشده معتبر نیست.');
  }

  const mobile = normalizeIranMobile(input.mobile);
  if (!isValidIranMobile(mobile)) {
    throw new AppError('شماره همراه باید با ۰۹ شروع شود و ۱۱ رقم باشد.');
  }

  const normalizedBirth = normalizeJalaliDateString(input.birthDateJalali);
  const [by, bm, bd] = normalizedBirth.split('/').map(Number);
  const { gy, gm, gd } = jalaliToGregorian(by, bm, bd);
  const birthDate = new Date(Date.UTC(gy, gm - 1, gd, 12, 0, 0));

  const computedAge = calculateAgeAtDate(normalizedBirth, activeCycle.startDate);
  if (computedAge < 1 || computedAge > 110) {
    throw new AppError('تاریخ تولد واردشده معتبر نیست.');
  }

  let parentMobile: string | null = null;
  if (input.parentMobile && input.parentMobile.trim() !== '') {
    parentMobile = normalizeIranMobile(input.parentMobile);
    if (!isValidIranMobile(parentMobile)) {
      throw new AppError('شماره تماس والدین باید ۱۱ رقم و با ۰۹ شروع شود.');
    }
  }

  if (computedAge < 18 && !parentMobile) {
    throw new AppError(
      'برای افراد زیر ۱۸ سال وارد کردن شماره تماس والدین الزامی است.',
      400,
      'PARENT_MOBILE_REQUIRED'
    );
  }

  const settings = await getSystemSettings();
  const db = getDb();

  // بررسی فاز محل سکونت
  const [phase] = await db
    .select()
    .from(schema.pardisPhases)
    .where(and(eq(schema.pardisPhases.id, input.phaseId), eq(schema.pardisPhases.isActive, true)))
    .limit(1);
  if (!phase) {
    throw new AppError('محل سکونت انتخاب‌شده معتبر نیست.');
  }

  const result = await db.transaction(async (tx) => {
    // قفل ردیف روی برنامه مسجد برای جلوگیری قطعی از ثبت‌نام بیش از ظرفیت در درخواست‌های هم‌زمان
    const lockRes = await tx.execute(
      sql`SELECT cm.id, cm.cycle_id, cm.mosque_id, cm.program_type, cm.accepted_gender,
                 cm.min_age, cm.max_age, cm.capacity, cm.fee_toman, cm.is_active,
                 m.name AS mosque_name, m.is_active AS mosque_is_active
          FROM cycle_mosques cm
          INNER JOIN mosques m ON m.id = cm.mosque_id
          WHERE cm.id = ${input.cycleMosqueId}
          FOR UPDATE OF cm`
    );

    const cm = lockRes.rows[0] as
      | {
          id: string;
          cycle_id: string;
          mosque_id: string;
          program_type:
            | 'PUBLIC_MEN'
            | 'PUBLIC_WOMEN'
            | 'MOTHER_CHILD'
            | 'FATHER_CHILD'
            | 'STUDENT_BOYS'
            | 'STUDENT_GIRLS';
          accepted_gender: 'MALE' | 'FEMALE' | 'BOTH';
          min_age: number;
          max_age: number;
          capacity: number;
          fee_toman: number;
          is_active: boolean;
          mosque_name: string;
          mosque_is_active: boolean;
        }
      | undefined;

    if (!cm || cm.cycle_id !== activeCycle.id || !cm.is_active || !cm.mosque_is_active) {
      throw new AppError('مسجد یا برنامه انتخاب‌شده در این دوره فعال نیست.', 400, 'INVALID_MOSQUE');
    }

    // اعتبارسنجی جنسیت و سن در سمت سرور
    if (!isGenderEligible(input.gender, cm.accepted_gender)) {
      throw new AppError('جنسیت شما با شرایط پذیرش این مسجد مطابقت ندارد.', 400, 'GENDER_MISMATCH');
    }

    const isFamilyProgram =
      cm.program_type === 'MOTHER_CHILD' || cm.program_type === 'FATHER_CHILD';
    let familyRole: 'PARENT' | 'CHILD' | null = input.familyRole ?? null;
    let familyGroupId: string | null = input.familyGroupId ?? null;

    if (isFamilyProgram) {
      if (!familyRole) {
        familyRole = computedAge >= 18 ? 'PARENT' : 'CHILD';
      }
      if (familyRole === 'CHILD' && (computedAge < cm.min_age || computedAge > cm.max_age)) {
        throw new AppError(
          `سن فرزند در این برنامه باید بین ${toPersianDigits(cm.min_age)} تا ${toPersianDigits(cm.max_age)} سال باشد.`,
          400,
          'AGE_OUT_OF_RANGE'
        );
      }
      if (familyRole === 'PARENT' && computedAge < 18) {
        throw new AppError('سن والد باید حداقل ۱۸ سال باشد.', 400, 'AGE_OUT_OF_RANGE');
      }

      if (!familyGroupId && familyRole === 'CHILD' && input.parentNationalCode) {
        const pCode = normalizeNationalCode(input.parentNationalCode);
        const [parentReg] = await tx
          .select()
          .from(schema.registrations)
          .where(
            and(
              eq(schema.registrations.cycleId, activeCycle.id),
              eq(schema.registrations.cycleMosqueId, cm.id),
              eq(schema.registrations.nationalCode, pCode),
              isNull(schema.registrations.deletedAt)
            )
          )
          .limit(1);
        if (!parentReg) {
          throw new AppError(
            'پرونده والد با این کد ملی در این مسجد یافت نشد. ابتدا والد را ثبت‌نام کنید یا بدون اتصال ثبت‌نام کنید.',
            400,
            'PARENT_NOT_FOUND'
          );
        }
        familyGroupId = parentReg.familyGroupId ?? parentReg.id;
        if (!parentReg.familyGroupId) {
          await tx
            .update(schema.registrations)
            .set({ familyGroupId })
            .where(eq(schema.registrations.id, parentReg.id));
        }
      }

      if (!familyGroupId) {
        familyGroupId = crypto.randomUUID();
      }
    } else {
      if (computedAge < cm.min_age || computedAge > cm.max_age) {
        throw new AppError(
          `محدوده سنی مجاز این مسجد بین ${toPersianDigits(cm.min_age)} تا ${toPersianDigits(cm.max_age)} سال است (سن محاسبه‌شده شما: ${toPersianDigits(computedAge)} سال).`,
          400,
          'AGE_OUT_OF_RANGE'
        );
      }
      familyRole = null;
      familyGroupId = null;
    }

    // بررسی ثبت‌نام تکراری با کد ملی در دوره جاری
    if (!options?.allowDuplicateOverride) {
      const existingDup = await tx
        .select({ id: schema.registrations.id, trackingCode: schema.registrations.trackingCode })
        .from(schema.registrations)
        .where(
          and(
            eq(schema.registrations.cycleId, activeCycle.id),
            eq(schema.registrations.nationalCode, nationalCode),
            isNull(schema.registrations.deletedAt),
            sql`${schema.registrations.status} <> 'CANCELLED'`
          )
        )
        .limit(1);

      if (existingDup[0]) {
        throw new AppError(
          `این کد ملی قبلاً در ${activeCycle.title} ثبت‌نام شده است. برای مشاهده وضعیت، وارد حساب کاربری خود شوید.`,
          409,
          'DUPLICATE_NATIONAL_CODE'
        );
      }
    }

    // بررسی ظرفیت باقی‌مانده
    const occupied = await getOccupiedCountForCycleMosque(tx, cm.id, settings.capacityMode);
    if (occupied >= cm.capacity) {
      throw new AppError(
        `ظرفیت ${cm.mosque_name} تکمیل شده است.`,
        409,
        'MOSQUE_CAPACITY_FULL'
      );
    }

    const trackingCode = generateTrackingCode(activeCycle.jalaliYear);

    const [created] = await tx
      .insert(schema.registrations)
      .values({
        trackingCode,
        memberId: input.memberId ?? null,
        cycleId: activeCycle.id,
        cycleMosqueId: cm.id,
        mosqueId: cm.mosque_id,
        firstName,
        lastName,
        nationalCode,
        birthDate,
        birthDateJalali: normalizedBirth,
        computedAge,
        gender: input.gender,
        mobile,
        phaseId: phase.id,
        parentMobile,
        photoPath: input.photoPath ?? null,
        familyGroupId,
        familyRole,
        status: 'PENDING',
        isDuplicateOverride: Boolean(options?.allowDuplicateOverride),
        feeSnapshotToman: cm.fee_toman,
        paymentStatus: 'NOT_REQUIRED',
      })
      .returning();

    if (input.memberId) {
      await tx
        .update(schema.members)
        .set({
          fullName: `${firstName} ${lastName}`,
          updatedAt: new Date(),
        })
        .where(and(eq(schema.members.id, input.memberId), isNull(schema.members.fullName)));
    }

    return {
      registration: created,
      mosqueName: cm.mosque_name,
      cycleTitle: activeCycle.title,
    };
  });

  // ارسال پیامک غیرمسدودکننده
  await dispatchSms({
    cycleId: result.registration.cycleId,
    mosqueId: result.registration.mosqueId,
    recipientMobile: result.registration.mobile,
    templateKey: 'REGISTRATION_SUBMITTED',
    messageBody: `سلام ${result.registration.firstName} ${result.registration.lastName} عزیز، ثبت‌نام شما در ${result.mosqueName} (${result.cycleTitle}) ثبت شد و پس از بررسی مدیر مسجد نتیجه را در حساب کاربری خود می‌بینید.`,
  });

  if (options?.actorSession) {
    await logAudit({
      session: options.actorSession,
      mosqueId: result.registration.mosqueId,
      action: options.allowDuplicateOverride
        ? 'REGISTRATION_CREATE_DUPLICATE_OVERRIDE'
        : 'REGISTRATION_CREATE_ADMIN',
      entityType: 'registration',
      entityId: result.registration.id,
      afterData: {
        trackingCode: result.registration.trackingCode,
        status: result.registration.status,
      },
    });
  }

  return result;
}

export async function listRegistrationsForAdmin(
  session: SessionContext,
  filters: {
    cycleId?: string;
    mosqueId?: string;
    status?: 'PENDING' | 'APPROVED' | 'REJECTED' | 'CANCELLED';
    gender?: 'MALE' | 'FEMALE';
    search?: string;
  }
) {
  const db = getDb();
  const allowedIds = getAuthorizedMosqueIds(session);

  const conditions = [isNull(schema.registrations.deletedAt)];

  if (allowedIds !== null) {
    if (allowedIds.length === 0) return [];
    conditions.push(inArray(schema.registrations.mosqueId, allowedIds));
  }
  if (filters.mosqueId) {
    assertMosqueAccess(session, filters.mosqueId);
    conditions.push(eq(schema.registrations.mosqueId, filters.mosqueId));
  }
  if (filters.cycleId) {
    conditions.push(eq(schema.registrations.cycleId, filters.cycleId));
  }
  if (filters.status) {
    conditions.push(eq(schema.registrations.status, filters.status));
  }
  if (filters.gender) {
    conditions.push(eq(schema.registrations.gender, filters.gender));
  }
  if (filters.search && filters.search.trim()) {
    const q = `%${filters.search.trim()}%`;
    conditions.push(
      or(
        ilike(schema.registrations.firstName, q),
        ilike(schema.registrations.lastName, q),
        ilike(schema.registrations.nationalCode, q),
        ilike(schema.registrations.mobile, q),
        ilike(schema.registrations.trackingCode, q)
      )!
    );
  }

  return db
    .select({
      id: schema.registrations.id,
      trackingCode: schema.registrations.trackingCode,
      cycleId: schema.registrations.cycleId,
      cycleMosqueId: schema.registrations.cycleMosqueId,
      mosqueId: schema.registrations.mosqueId,
      mosqueName: schema.mosques.name,
      programType: schema.cycleMosques.programType,
      firstName: schema.registrations.firstName,
      lastName: schema.registrations.lastName,
      nationalCode: schema.registrations.nationalCode,
      birthDateJalali: schema.registrations.birthDateJalali,
      computedAge: schema.registrations.computedAge,
      gender: schema.registrations.gender,
      mobile: schema.registrations.mobile,
      parentMobile: schema.registrations.parentMobile,
      phaseId: schema.registrations.phaseId,
      phaseName: schema.pardisPhases.name,
      familyGroupId: schema.registrations.familyGroupId,
      familyRole: schema.registrations.familyRole,
      extraInfo: schema.registrations.extraInfo,
      status: schema.registrations.status,
      statusReason: schema.registrations.statusReason,
      feeSnapshotToman: schema.registrations.feeSnapshotToman,
      isDuplicateOverride: schema.registrations.isDuplicateOverride,
      createdAt: schema.registrations.createdAt,
      reviewedAt: schema.registrations.reviewedAt,
      cardVerifyToken: schema.issuedCards.verifyToken,
      cardNumber: schema.issuedCards.cardNumber,
      cardStatus: schema.issuedCards.status,
    })
    .from(schema.registrations)
    .innerJoin(schema.mosques, eq(schema.registrations.mosqueId, schema.mosques.id))
    .innerJoin(schema.cycleMosques, eq(schema.registrations.cycleMosqueId, schema.cycleMosques.id))
    .innerJoin(schema.pardisPhases, eq(schema.registrations.phaseId, schema.pardisPhases.id))
    .leftJoin(
      schema.issuedCards,
      and(
        eq(schema.issuedCards.registrationId, schema.registrations.id),
        eq(schema.issuedCards.status, 'ACTIVE')
      )
    )
    .where(and(...conditions))
    .orderBy(desc(schema.registrations.createdAt));
}

export async function approveRegistration(
  registrationId: string,
  session: SessionContext,
  baseUrl: string
) {
  const settings = await getSystemSettings();
  const db = getDb();

  const approved = await db.transaction(async (tx) => {
    const [reg] = await tx
      .select()
      .from(schema.registrations)
      .where(and(eq(schema.registrations.id, registrationId), isNull(schema.registrations.deletedAt)))
      .limit(1);

    if (!reg) throw new AppError('پرونده ثبت‌نام یافت نشد.', 404, 'NOT_FOUND');
    assertMosqueAccess(session, reg.mosqueId);

    if (reg.status === 'CANCELLED') {
      throw new AppError('پرونده لغوشده قابل تأیید نیست.');
    }

    // قفل ردیف روی ظرفیت مسجد
    const lockRes = await tx.execute(
      sql`SELECT cm.id, cm.capacity, m.name AS mosque_name, c.title AS cycle_title, c.jalali_year
          FROM cycle_mosques cm
          INNER JOIN mosques m ON m.id = cm.mosque_id
          INNER JOIN cycles c ON c.id = cm.cycle_id
          WHERE cm.id = ${reg.cycleMosqueId}
          FOR UPDATE OF cm`
    );
    const cm = lockRes.rows[0] as {
      id: string;
      capacity: number;
      mosque_name: string;
      cycle_title: string;
      jalali_year: number;
    };

    if (reg.status !== 'APPROVED') {
      const occupied = await getOccupiedCountForCycleMosque(
        tx,
        cm.id,
        settings.capacityMode,
        reg.id
      );
      if (occupied >= cm.capacity) {
        throw new AppError(
          `ظرفیت ${cm.mosque_name} پر است. برای تأیید این فرد ابتدا ظرفیت مسجد را افزایش دهید.`,
          409,
          'CAPACITY_EXCEEDED'
        );
      }
    }

    const [updatedReg] = await tx
      .update(schema.registrations)
      .set({
        status: 'APPROVED',
        statusReason: null,
        reviewedBy: session.userId,
        reviewedAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(schema.registrations.id, reg.id))
      .returning();

    const card = await issueCardForRegistration(tx, {
      registrationId: reg.id,
      cycleId: reg.cycleId,
      mosqueId: reg.mosqueId,
      jalaliYear: cm.jalali_year,
      issuedByUserId: session.userId,
    });

    return {
      beforeStatus: reg.status,
      registration: updatedReg,
      card,
      mosqueName: cm.mosque_name,
      cycleTitle: cm.cycle_title,
    };
  });

  await logAudit({
    session,
    mosqueId: approved.registration.mosqueId,
    action: 'REGISTRATION_APPROVED',
    entityType: 'registration',
    entityId: approved.registration.id,
    beforeData: { status: approved.beforeStatus },
    afterData: { status: 'APPROVED', cardNumber: approved.card.cardNumber },
  });

  const cardUrl = `${baseUrl.replace(/\/+$/, '')}/card/${approved.card.verifyToken}`;
  await dispatchSms({
    cycleId: approved.registration.cycleId,
    mosqueId: approved.registration.mosqueId,
    recipientMobile: approved.registration.mobile,
    templateKey: 'REGISTRATION_APPROVED_WITH_CARD',
    messageBody: `معتکف گرامی ${approved.registration.firstName} ${approved.registration.lastName}، ثبت‌نام شما در ${approved.mosqueName} (${approved.cycleTitle}) تأیید شد. لینک کارت دیجیتال شما: ${cardUrl}`,
  });

  return approved;
}

export async function rejectOrCancelRegistration(
  registrationId: string,
  targetStatus: 'REJECTED' | 'CANCELLED',
  reason: string | null,
  session: SessionContext
) {
  const db = getDb();
  const result = await db.transaction(async (tx) => {
    const [reg] = await tx
      .select()
      .from(schema.registrations)
      .where(and(eq(schema.registrations.id, registrationId), isNull(schema.registrations.deletedAt)))
      .limit(1);

    if (!reg) throw new AppError('پرونده ثبت‌نام یافت نشد.', 404, 'NOT_FOUND');
    assertMosqueAccess(session, reg.mosqueId);

    const [updated] = await tx
      .update(schema.registrations)
      .set({
        status: targetStatus,
        statusReason: reason?.trim() || null,
        reviewedBy: session.userId,
        reviewedAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(schema.registrations.id, reg.id))
      .returning();

    // اگر کارت فعالی صادر شده بود، ابطال شود
    await tx
      .update(schema.issuedCards)
      .set({ status: 'REVOKED', revokedAt: new Date() })
      .where(
        and(
          eq(schema.issuedCards.registrationId, reg.id),
          eq(schema.issuedCards.status, 'ACTIVE')
        )
      );

    return { beforeStatus: reg.status, registration: updated };
  });

  await logAudit({
    session,
    mosqueId: result.registration.mosqueId,
    action: targetStatus === 'REJECTED' ? 'REGISTRATION_REJECTED' : 'REGISTRATION_CANCELLED',
    entityType: 'registration',
    entityId: result.registration.id,
    beforeData: { status: result.beforeStatus },
    afterData: { status: targetStatus, statusReason: result.registration.statusReason },
  });

  await dispatchSms({
    cycleId: result.registration.cycleId,
    mosqueId: result.registration.mosqueId,
    recipientMobile: result.registration.mobile,
    templateKey: targetStatus === 'REJECTED' ? 'REGISTRATION_REJECTED' : 'REGISTRATION_CANCELLED',
    messageBody:
      targetStatus === 'REJECTED'
        ? `سلام، درخواست ثبت‌نام شما در اعتکاف پذیرفته نشد.${result.registration.statusReason ? ` دلیل: ${result.registration.statusReason}` : ''} جزئیات را در حساب کاربری ببینید.`
        : `ثبت‌نام شما در اعتکاف لغو شد. برای جزئیات بیشتر به حساب کاربری خود سر بزنید.`,
  });

  return result.registration;
}

export async function updateRegistrationByAdmin(
  registrationId: string,
  input: {
    firstName?: string;
    lastName?: string;
    mobile?: string;
    parentMobile?: string | null;
    phaseId?: string;
    extraInfo?: Record<string, unknown>;
  },
  session: SessionContext
) {
  const db = getDb();
  const [existing] = await db
    .select()
    .from(schema.registrations)
    .where(and(eq(schema.registrations.id, registrationId), isNull(schema.registrations.deletedAt)))
    .limit(1);

  if (!existing) throw new AppError('پرونده ثبت‌نام یافت نشد.', 404, 'NOT_FOUND');
  assertMosqueAccess(session, existing.mosqueId);

  let nextMobile = existing.mobile;
  if (input.mobile !== undefined) {
    nextMobile = normalizeIranMobile(input.mobile);
    if (!isValidIranMobile(nextMobile)) {
      throw new AppError('شماره همراه معتبر نیست.');
    }
  }

  let nextParentMobile = existing.parentMobile;
  if (input.parentMobile !== undefined) {
    if (input.parentMobile && input.parentMobile.trim()) {
      nextParentMobile = normalizeIranMobile(input.parentMobile);
      if (!isValidIranMobile(nextParentMobile)) {
        throw new AppError('شماره والدین معتبر نیست.');
      }
    } else {
      nextParentMobile = null;
    }
  }

  const [updated] = await db
    .update(schema.registrations)
    .set({
      ...(input.firstName !== undefined ? { firstName: input.firstName.trim() } : {}),
      ...(input.lastName !== undefined ? { lastName: input.lastName.trim() } : {}),
      mobile: nextMobile,
      parentMobile: nextParentMobile,
      ...(input.phaseId !== undefined ? { phaseId: input.phaseId } : {}),
      ...(input.extraInfo !== undefined ? { extraInfo: input.extraInfo } : {}),
      updatedAt: new Date(),
    })
    .where(eq(schema.registrations.id, existing.id))
    .returning();

  await logAudit({
    session,
    mosqueId: existing.mosqueId,
    action: 'REGISTRATION_UPDATED',
    entityType: 'registration',
    entityId: existing.id,
    beforeData: {
      firstName: existing.firstName,
      lastName: existing.lastName,
      mobile: existing.mobile,
      extraInfo: existing.extraInfo,
    },
    afterData: {
      firstName: updated.firstName,
      lastName: updated.lastName,
      mobile: updated.mobile,
      extraInfo: updated.extraInfo,
    },
  });

  return updated;
}

export async function softDeleteRegistration(registrationId: string, session: SessionContext) {
  const db = getDb();
  const [existing] = await db
    .select()
    .from(schema.registrations)
    .where(and(eq(schema.registrations.id, registrationId), isNull(schema.registrations.deletedAt)))
    .limit(1);

  if (!existing) throw new AppError('پرونده ثبت‌نام یافت نشد.', 404, 'NOT_FOUND');
  assertMosqueAccess(session, existing.mosqueId);

  const [deleted] = await db.transaction(async (tx) => {
    const [upd] = await tx
      .update(schema.registrations)
      .set({
        deletedAt: new Date(),
        deletedBy: session.userId,
        status: 'CANCELLED',
        updatedAt: new Date(),
      })
      .where(eq(schema.registrations.id, existing.id))
      .returning();

    await tx
      .update(schema.issuedCards)
      .set({ status: 'REVOKED', revokedAt: new Date() })
      .where(eq(schema.issuedCards.registrationId, existing.id));

    return [upd];
  });

  await logAudit({
    session,
    mosqueId: existing.mosqueId,
    action: 'REGISTRATION_SOFT_DELETED',
    entityType: 'registration',
    entityId: existing.id,
    beforeData: { trackingCode: existing.trackingCode, status: existing.status },
    afterData: { deletedAt: deleted.deletedAt },
  });

  return deleted;
}
