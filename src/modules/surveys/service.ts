import crypto from 'node:crypto';
import { and, asc, desc, eq, inArray, isNull, sql } from 'drizzle-orm';
import { getDb, schema } from '@/db';
import type { SurveyTargetConfig } from '@/db/schema';
import { AppError } from '@/lib/http';
import { parseJalaliDateTimeToUtc } from '@/lib/jalali';
import {
  isValidIranMobile,
  isValidIranNationalCode,
  normalizeIranMobile,
  normalizeNationalCode,
} from '@/lib/validation';
import { logAudit } from '@/modules/auth/audit';
import { assertMosqueAccess, getAuthorizedMosqueIds } from '@/modules/auth/guards';
import type { SessionContext } from '@/modules/auth/session';
import { getActiveCycle } from '@/modules/cycles/service';

export interface SurveyQuestionInput {
  questionText: string;
  questionType: 'SINGLE_CHOICE' | 'MULTI_CHOICE' | 'RATING' | 'TEXT';
  options?: string[];
  isRequired?: boolean;
}

export interface CreateSurveyInput {
  cycleId?: string;
  scope: 'MOSQUE_ONLY' | 'COUNTY_WIDE';
  ownerMosqueId?: string | null;
  title: string;
  description?: string | null;
  targetDay?: string | null;
  isMandatory?: boolean;
  isAnonymous?: boolean;
  allowMultipleResponses?: boolean;
  startsAtJalali: string;
  startsTime?: string;
  endsAtJalali: string;
  endsTime?: string;
  targetConfig?: SurveyTargetConfig;
  status?: 'DRAFT' | 'ACTIVE' | 'CLOSED';
  questions: SurveyQuestionInput[];
}

function hashRespondent(surveyId: string, nationalCode: string): string {
  const secret = process.env.SESSION_SECRET ?? 'pardis-etekaf-survey-secret';
  return crypto.createHmac('sha256', secret).update(`${surveyId}:${nationalCode}`).digest('hex');
}

export async function createSurvey(session: SessionContext, input: CreateSurveyInput) {
  const db = getDb();
  let ownerMosqueId = input.ownerMosqueId ?? null;

  if (input.scope === 'COUNTY_WIDE') {
    if (session.role !== 'SUPER_ADMIN') {
      throw new AppError(
        'ایجاد نظرسنجی سراسری شهرستان فقط توسط مدیر اصلی مجاز است.',
        403,
        'FORBIDDEN_COUNTY_SURVEY'
      );
    }
    ownerMosqueId = null;
  } else {
    if (session.role === 'MOSQUE_ADMIN') {
      if (!ownerMosqueId) {
        ownerMosqueId = session.mosqueIds[0] ?? null;
      }
      if (!ownerMosqueId) {
        throw new AppError('هیچ مسجدی به حساب شما منتسب نشده است.', 403, 'FORBIDDEN_MOSQUE_ACCESS');
      }
      assertMosqueAccess(session, ownerMosqueId);
    } else if (!ownerMosqueId) {
      throw new AppError('برای نظرسنجی اختصاصی، انتخاب مسجد الزامی است.');
    }
  }

  let cycleId = input.cycleId;
  if (!cycleId) {
    const active = await getActiveCycle();
    if (!active) throw new AppError('هیچ دوره فعالی یافت نشد.');
    cycleId = active.id;
  }

  if (!input.questions || input.questions.length === 0) {
    throw new AppError('نظرسنجی باید حداقل یک پرسش داشته باشد.');
  }

  const startsAt = parseJalaliDateTimeToUtc(input.startsAtJalali, input.startsTime || '00:00');
  const endsAt = parseJalaliDateTimeToUtc(input.endsAtJalali, input.endsTime || '23:59');
  if (endsAt <= startsAt) {
    throw new AppError('زمان پایان نظرسنجی باید بعد از زمان شروع باشد.');
  }

  const publicSlug = `srv-${crypto.randomBytes(5).toString('hex')}`;

  const created = await db.transaction(async (tx) => {
    const [survey] = await tx
      .insert(schema.surveys)
      .values({
        cycleId,
        scope: input.scope,
        ownerMosqueId,
        title: input.title.trim(),
        description: input.description?.trim() || null,
        targetDay: input.targetDay?.trim() || null,
        isMandatory: Boolean(input.isMandatory),
        isAnonymous: input.isAnonymous ?? true,
        allowMultipleResponses: Boolean(input.allowMultipleResponses),
        startsAt,
        endsAt,
        targetConfig:
          input.scope === 'COUNTY_WIDE'
            ? input.targetConfig || { targetAllMosques: true, gender: 'ALL' }
            : { mosqueIds: ownerMosqueId ? [ownerMosqueId] : [], gender: 'ALL' },
        status: input.status ?? 'ACTIVE',
        publicSlug,
        createdBy: session.userId,
      })
      .returning();

    const qValues = input.questions.map((q, idx) => ({
      surveyId: survey.id,
      questionText: q.questionText.trim(),
      questionType: q.questionType,
      options: (q.options || []).map((o) => o.trim()).filter(Boolean),
      isRequired: q.isRequired ?? true,
      sortOrder: idx + 1,
    }));

    const questions = await tx.insert(schema.surveyQuestions).values(qValues).returning();
    return { survey, questions };
  });

  await logAudit({
    session,
    mosqueId: ownerMosqueId,
    action: 'SURVEY_CREATED',
    entityType: 'survey',
    entityId: created.survey.id,
    afterData: { title: created.survey.title, scope: created.survey.scope },
  });

  return created;
}

export async function listSurveysForAdmin(session: SessionContext, cycleId?: string) {
  const db = getDb();
  const allowedIds = getAuthorizedMosqueIds(session);

  const conditions = [];
  if (cycleId) {
    conditions.push(eq(schema.surveys.cycleId, cycleId));
  }
  if (allowedIds !== null) {
    if (allowedIds.length === 0) return [];
    conditions.push(eq(schema.surveys.scope, 'MOSQUE_ONLY'));
    conditions.push(inArray(schema.surveys.ownerMosqueId, allowedIds));
  }

  const rows = await db
    .select({
      id: schema.surveys.id,
      cycleId: schema.surveys.cycleId,
      cycleTitle: schema.cycles.title,
      scope: schema.surveys.scope,
      ownerMosqueId: schema.surveys.ownerMosqueId,
      ownerMosqueName: schema.mosques.name,
      title: schema.surveys.title,
      description: schema.surveys.description,
      targetDay: schema.surveys.targetDay,
      isMandatory: schema.surveys.isMandatory,
      isAnonymous: schema.surveys.isAnonymous,
      allowMultipleResponses: schema.surveys.allowMultipleResponses,
      startsAt: schema.surveys.startsAt,
      endsAt: schema.surveys.endsAt,
      status: schema.surveys.status,
      publicSlug: schema.surveys.publicSlug,
      createdAt: schema.surveys.createdAt,
    })
    .from(schema.surveys)
    .innerJoin(schema.cycles, eq(schema.surveys.cycleId, schema.cycles.id))
    .leftJoin(schema.mosques, eq(schema.surveys.ownerMosqueId, schema.mosques.id))
    .where(conditions.length > 0 ? and(...conditions) : undefined)
    .orderBy(desc(schema.surveys.createdAt));

  const counts = await db
    .select({
      surveyId: schema.surveyResponses.surveyId,
      cnt: sql<number>`count(*)::int`,
    })
    .from(schema.surveyResponses)
    .groupBy(schema.surveyResponses.surveyId);
  const countMap = new Map(counts.map((c) => [c.surveyId, c.cnt]));

  return rows.map((r) => ({
    ...r,
    responseCount: countMap.get(r.id) ?? 0,
  }));
}

export async function updateSurveyStatus(
  session: SessionContext,
  surveyId: string,
  status: 'DRAFT' | 'ACTIVE' | 'CLOSED'
) {
  const db = getDb();
  const [existing] = await db
    .select()
    .from(schema.surveys)
    .where(eq(schema.surveys.id, surveyId))
    .limit(1);

  if (!existing) throw new AppError('نظرسنجی یافت نشد.', 404, 'NOT_FOUND');
  if (existing.scope === 'COUNTY_WIDE') {
    if (session.role !== 'SUPER_ADMIN') {
      throw new AppError('دسترسی غیرمجاز به نظرسنجی سراسری.', 403, 'FORBIDDEN');
    }
  } else if (existing.ownerMosqueId) {
    assertMosqueAccess(session, existing.ownerMosqueId);
  }

  const [updated] = await db
    .update(schema.surveys)
    .set({ status, updatedAt: new Date() })
    .where(eq(schema.surveys.id, surveyId))
    .returning();
  return updated;
}

/**
 * فهرست نظرسنجی‌های فعال عمومی (بدون هیچ‌گونه اطلاعات آماری یا نتایج)
 */
export async function listPublicActiveSurveys(now = new Date()) {
  const db = getDb();
  const activeCycle = await getActiveCycle();
  if (!activeCycle) return [];

  const rows = await db
    .select({
      id: schema.surveys.id,
      title: schema.surveys.title,
      description: schema.surveys.description,
      scope: schema.surveys.scope,
      targetDay: schema.surveys.targetDay,
      isMandatory: schema.surveys.isMandatory,
      isAnonymous: schema.surveys.isAnonymous,
      startsAt: schema.surveys.startsAt,
      endsAt: schema.surveys.endsAt,
      publicSlug: schema.surveys.publicSlug,
      mosqueName: schema.mosques.name,
    })
    .from(schema.surveys)
    .leftJoin(schema.mosques, eq(schema.surveys.ownerMosqueId, schema.mosques.id))
    .where(and(eq(schema.surveys.cycleId, activeCycle.id), eq(schema.surveys.status, 'ACTIVE')))
    .orderBy(desc(schema.surveys.createdAt));

  return rows.filter((s) => now >= s.startsAt && now <= s.endsAt);
}

/**
 * دریافت فرم نظرسنجی عمومی (فقط پرسش‌ها؛ هرگز نتایج برگردانده نمی‌شود)
 */
export async function getPublicSurveyBySlug(slug: string) {
  const db = getDb();
  const [survey] = await db
    .select({
      id: schema.surveys.id,
      cycleId: schema.surveys.cycleId,
      scope: schema.surveys.scope,
      ownerMosqueId: schema.surveys.ownerMosqueId,
      mosqueName: schema.mosques.name,
      title: schema.surveys.title,
      description: schema.surveys.description,
      targetDay: schema.surveys.targetDay,
      isMandatory: schema.surveys.isMandatory,
      isAnonymous: schema.surveys.isAnonymous,
      allowMultipleResponses: schema.surveys.allowMultipleResponses,
      startsAt: schema.surveys.startsAt,
      endsAt: schema.surveys.endsAt,
      status: schema.surveys.status,
      publicSlug: schema.surveys.publicSlug,
    })
    .from(schema.surveys)
    .leftJoin(schema.mosques, eq(schema.surveys.ownerMosqueId, schema.mosques.id))
    .where(eq(schema.surveys.publicSlug, slug))
    .limit(1);

  if (!survey) return null;

  const questions = await db
    .select({
      id: schema.surveyQuestions.id,
      questionText: schema.surveyQuestions.questionText,
      questionType: schema.surveyQuestions.questionType,
      options: schema.surveyQuestions.options,
      isRequired: schema.surveyQuestions.isRequired,
      sortOrder: schema.surveyQuestions.sortOrder,
    })
    .from(schema.surveyQuestions)
    .where(eq(schema.surveyQuestions.surveyId, survey.id))
    .orderBy(asc(schema.surveyQuestions.sortOrder));

  return { survey, questions };
}

export async function submitSurveyResponse(
  slug: string,
  input: {
    nationalCode: string;
    mobile: string;
    answers: Array<{
      questionId: string;
      selectedOptions?: string[];
      ratingValue?: number | null;
      textValue?: string | null;
    }>;
  },
  now = new Date()
) {
  const db = getDb();
  const [survey] = await db
    .select()
    .from(schema.surveys)
    .where(eq(schema.surveys.publicSlug, slug))
    .limit(1);

  if (!survey) throw new AppError('نظرسنجی مورد نظر یافت نشد.', 404, 'NOT_FOUND');
  if (survey.status !== 'ACTIVE') {
    throw new AppError('این نظرسنجی در حال حاضر فعال نیست.', 400, 'SURVEY_NOT_ACTIVE');
  }
  if (now < survey.startsAt || now > survey.endsAt) {
    throw new AppError('زمان شرکت در این نظرسنجی باز نیست.', 400, 'SURVEY_OUT_OF_WINDOW');
  }

  const nationalCode = normalizeNationalCode(input.nationalCode);
  const mobile = normalizeIranMobile(input.mobile);
  if (!isValidIranNationalCode(nationalCode) || !isValidIranMobile(mobile)) {
    throw new AppError('کد ملی یا شماره همراه واردشده معتبر نیست.');
  }

  // تطابق با پرونده معتکف در همین دوره (تأییدشده یا در انتظار بررسی)
  const [reg] = await db
    .select()
    .from(schema.registrations)
    .where(
      and(
        eq(schema.registrations.cycleId, survey.cycleId),
        eq(schema.registrations.nationalCode, nationalCode),
        eq(schema.registrations.mobile, mobile),
        isNull(schema.registrations.deletedAt),
        inArray(schema.registrations.status, ['APPROVED', 'PENDING'])
      )
    )
    .limit(1);

  if (!reg) {
    throw new AppError(
      'ثبت‌نام معتبری با این کد ملی و شماره همراه در این دوره یافت نشد.',
      403,
      'NOT_ELIGIBLE_RESPONDENT'
    );
  }

  if (survey.scope === 'MOSQUE_ONLY' && survey.ownerMosqueId !== reg.mosqueId) {
    throw new AppError(
      'این نظرسنجی اختصاصی معتکفین مسجد دیگری است.',
      403,
      'SURVEY_MOSQUE_MISMATCH'
    );
  }

  if (survey.scope === 'COUNTY_WIDE') {
    const cfg = survey.targetConfig || {};
    if (!cfg.targetAllMosques && cfg.mosqueIds && cfg.mosqueIds.length > 0) {
      if (!cfg.mosqueIds.includes(reg.mosqueId)) {
        throw new AppError(
          'این نظرسنجی برای مسجد محل اعتکاف شما تعریف نشده است.',
          403,
          'SURVEY_TARGET_MISMATCH'
        );
      }
    }
    if (cfg.gender && cfg.gender !== 'ALL' && reg.gender !== cfg.gender) {
      throw new AppError(
        'این نظرسنجی مربوط به گروه جنسیتی دیگری است.',
        403,
        'SURVEY_GENDER_MISMATCH'
      );
    }
  }

  const respondentHash = hashRespondent(survey.id, nationalCode);
  if (!survey.allowMultipleResponses) {
    const existing = await db
      .select({ id: schema.surveyResponses.id })
      .from(schema.surveyResponses)
      .where(
        and(
          eq(schema.surveyResponses.surveyId, survey.id),
          eq(schema.surveyResponses.respondentHash, respondentHash)
        )
      )
      .limit(1);
    if (existing[0]) {
      throw new AppError('شما قبلاً در این نظرسنجی شرکت کرده‌اید.', 409, 'ALREADY_RESPONDED');
    }
  }

  const questions = await db
    .select()
    .from(schema.surveyQuestions)
    .where(eq(schema.surveyQuestions.surveyId, survey.id))
    .orderBy(asc(schema.surveyQuestions.sortOrder));

  const answerMap = new Map(input.answers.map((a) => [a.questionId, a]));

  for (const q of questions) {
    const ans = answerMap.get(q.id);
    if (q.isRequired) {
      if (!ans) {
        throw new AppError(`پاسخ به پرسش «${q.questionText}» الزامی است.`);
      }
      if (q.questionType === 'RATING') {
        if (!ans.ratingValue || ans.ratingValue < 1 || ans.ratingValue > 5) {
          throw new AppError(`برای پرسش «${q.questionText}» امتیازی بین ۱ تا ۵ انتخاب کنید.`);
        }
      } else if (q.questionType === 'TEXT') {
        if (!ans.textValue || !ans.textValue.trim()) {
          throw new AppError(`پاسخ تشریحی برای «${q.questionText}» الزامی است.`);
        }
      } else {
        if (!ans.selectedOptions || ans.selectedOptions.length === 0) {
          throw new AppError(`انتخاب گزینه برای «${q.questionText}» الزامی است.`);
        }
      }
    }
  }

  await db.transaction(async (tx) => {
    const [resp] = await tx
      .insert(schema.surveyResponses)
      .values({
        surveyId: survey.id,
        cycleId: survey.cycleId,
        mosqueId: reg.mosqueId,
        // در نظرسنجی ناشناس هویت فرد ذخیره نمی‌شود
        registrationId: survey.isAnonymous ? null : reg.id,
        respondentHash,
      })
      .returning();

    const answerRows = questions
      .map((q) => {
        const a = answerMap.get(q.id);
        if (!a) return null;
        return {
          responseId: resp.id,
          questionId: q.id,
          selectedOptions: a.selectedOptions || [],
          ratingValue: a.ratingValue ?? null,
          textValue: a.textValue?.trim() || null,
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);

    if (answerRows.length > 0) {
      await tx.insert(schema.surveyAnswers).values(answerRows);
    }
  });

  // توجه: هرگز نتایج به پاسخ‌دهنده بازگردانده نمی‌شود
  return { submitted: true, message: 'نظر شما با تشکر و با حفظ محرمانگی ثبت شد.' };
}

export async function getSurveyResultsForAdmin(session: SessionContext, surveyId: string) {
  const db = getDb();
  const [survey] = await db
    .select({
      id: schema.surveys.id,
      cycleId: schema.surveys.cycleId,
      scope: schema.surveys.scope,
      ownerMosqueId: schema.surveys.ownerMosqueId,
      title: schema.surveys.title,
      isAnonymous: schema.surveys.isAnonymous,
      status: schema.surveys.status,
      mosqueName: schema.mosques.name,
    })
    .from(schema.surveys)
    .leftJoin(schema.mosques, eq(schema.surveys.ownerMosqueId, schema.mosques.id))
    .where(eq(schema.surveys.id, surveyId))
    .limit(1);

  if (!survey) throw new AppError('نظرسنجی یافت نشد.', 404, 'NOT_FOUND');

  if (survey.scope === 'COUNTY_WIDE') {
    if (session.role !== 'SUPER_ADMIN') {
      throw new AppError(
        'مشاهده نتایج نظرسنجی سراسری فقط برای مدیر اصلی مجاز است.',
        403,
        'FORBIDDEN_SURVEY_RESULTS'
      );
    }
  } else if (survey.ownerMosqueId) {
    assertMosqueAccess(session, survey.ownerMosqueId);
  }

  const [questions, responses, answers] = await Promise.all([
    db
      .select()
      .from(schema.surveyQuestions)
      .where(eq(schema.surveyQuestions.surveyId, survey.id))
      .orderBy(asc(schema.surveyQuestions.sortOrder)),
    db
      .select({
        id: schema.surveyResponses.id,
        mosqueId: schema.surveyResponses.mosqueId,
        mosqueName: schema.mosques.name,
        submittedAt: schema.surveyResponses.submittedAt,
      })
      .from(schema.surveyResponses)
      .leftJoin(schema.mosques, eq(schema.surveyResponses.mosqueId, schema.mosques.id))
      .where(eq(schema.surveyResponses.surveyId, survey.id)),
    db
      .select({
        questionId: schema.surveyAnswers.questionId,
        selectedOptions: schema.surveyAnswers.selectedOptions,
        ratingValue: schema.surveyAnswers.ratingValue,
        textValue: schema.surveyAnswers.textValue,
      })
      .from(schema.surveyAnswers)
      .innerJoin(
        schema.surveyResponses,
        eq(schema.surveyAnswers.responseId, schema.surveyResponses.id)
      )
      .where(eq(schema.surveyResponses.surveyId, survey.id)),
  ]);

  const totalResponses = responses.length;

  const byMosqueMap = new Map<string, number>();
  for (const r of responses) {
    const label = r.mosqueName || 'نامشخص';
    byMosqueMap.set(label, (byMosqueMap.get(label) ?? 0) + 1);
  }
  const byMosque = Array.from(byMosqueMap.entries()).map(([mosqueName, count]) => ({
    mosqueName,
    count,
  }));

  const questionStats = questions.map((q) => {
    const qAnswers = answers.filter((a) => a.questionId === q.id);

    if (q.questionType === 'SINGLE_CHOICE' || q.questionType === 'MULTI_CHOICE') {
      const optionCounts = new Map<string, number>();
      for (const opt of q.options) optionCounts.set(opt, 0);
      for (const a of qAnswers) {
        for (const opt of a.selectedOptions) {
          optionCounts.set(opt, (optionCounts.get(opt) ?? 0) + 1);
        }
      }
      const totalVotes = qAnswers.length || 1;
      const distribution = Array.from(optionCounts.entries()).map(([option, count]) => ({
        option,
        count,
        percent: qAnswers.length === 0 ? 0 : Math.round((count / totalVotes) * 100),
      }));
      return {
        id: q.id,
        questionText: q.questionText,
        questionType: q.questionType,
        answerCount: qAnswers.length,
        distribution,
      };
    }

    if (q.questionType === 'RATING') {
      const ratings = qAnswers
        .map((a) => a.ratingValue)
        .filter((v): v is number => typeof v === 'number');
      const avg =
        ratings.length === 0
          ? 0
          : Number((ratings.reduce((s, v) => s + v, 0) / ratings.length).toFixed(2));
      const ratingDistribution = [1, 2, 3, 4, 5].map((star) => ({
        star,
        count: ratings.filter((v) => v === star).length,
      }));
      return {
        id: q.id,
        questionText: q.questionText,
        questionType: q.questionType,
        answerCount: ratings.length,
        averageRating: avg,
        ratingDistribution,
      };
    }

    const texts = qAnswers
      .map((a) => a.textValue)
      .filter((v): v is string => Boolean(v && v.trim()));
    return {
      id: q.id,
      questionText: q.questionText,
      questionType: q.questionType,
      answerCount: texts.length,
      textResponses: texts,
    };
  });

  return {
    survey,
    totalResponses,
    byMosque,
    questions: questionStats,
  };
}
