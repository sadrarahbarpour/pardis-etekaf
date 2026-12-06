import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { eq } from 'drizzle-orm';
import { schema } from '@/db';
import type { SessionContext } from '@/modules/auth/session';
import { createPublicRegistration } from '@/modules/registrations/service';
import {
  createSurvey,
  getPublicSurveyBySlug,
  getSurveyResultsForAdmin,
  submitSurveyResponse,
} from '@/modules/surveys/service';
import { createTestDatabase } from '../helpers/test-db';

describe('نظرسنجی مسجدی و سراسری، ناشناس بودن و محرمانگی کامل نتایج', () => {
  let ctx: Awaited<ReturnType<typeof createTestDatabase>>;

  beforeEach(async () => {
    ctx = await createTestDatabase();
  });

  afterEach(async () => {
    await ctx.cleanup();
  });

  it('نظرسنجی ناشناس هویت فرد را ذخیره نمی‌کند، از پاسخ تکراری جلوگیری می‌کند و نتایج برای مدیر مسجد دیگر مسدود است', async () => {
    const mosques = await ctx.db.select().from(schema.mosques);
    const jame = mosques.find((m) => m.name.includes('جامع'))!;
    const ghadir = mosques.find((m) => m.name.includes('الغدیر'))!;
    const [phase] = await ctx.db.select().from(schema.pardisPhases).limit(1);
    const [studentBoys] = await ctx.db
      .select()
      .from(schema.cycleMosques)
      .where(eq(schema.cycleMosques.programType, 'STUDENT_BOYS'))
      .limit(1);

    const [superUser] = await ctx.db
      .select()
      .from(schema.users)
      .where(eq(schema.users.username, 'admin'))
      .limit(1);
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

    const superSession: SessionContext = {
      sessionId: 's1',
      userId: superUser.id,
      fullName: superUser.fullName,
      username: superUser.username,
      role: 'SUPER_ADMIN',
      mosqueIds: [],
      mosques: [],
    };
    const jameSession: SessionContext = {
      sessionId: 's2',
      userId: jameUser.id,
      fullName: jameUser.fullName,
      username: jameUser.username,
      role: 'MOSQUE_ADMIN',
      mosqueIds: [jame.id],
      mosques: [{ id: jame.id, name: jame.name }],
    };
    const ghadirSession: SessionContext = {
      sessionId: 's3',
      userId: ghadirUser.id,
      fullName: ghadirUser.fullName,
      username: ghadirUser.username,
      role: 'MOSQUE_ADMIN',
      mosqueIds: [ghadir.id],
      mosques: [{ id: ghadir.id, name: ghadir.name }],
    };

    // ۱. مدیر مسجد نباید بتواند نظرسنجی سراسری ایجاد کند
    await expect(
      createSurvey(jameSession, {
        scope: 'COUNTY_WIDE',
        title: 'سراسری غیرمجاز',
        startsAtJalali: '1405/09/01',
        endsAtJalali: '1406/12/29',
        questions: [{ questionText: 'سوال', questionType: 'RATING' }],
      })
    ).rejects.toMatchObject({ statusCode: 403, code: 'FORBIDDEN_COUNTY_SURVEY' });

    // ۲. مدیر مسجد جامع یک نظرسنجی اختصاصی ناشناس می‌سازد
    const createdMosqueSurvey = await createSurvey(jameSession, {
      scope: 'MOSQUE_ONLY',
      ownerMosqueId: jame.id,
      title: 'نظرسنجی روز اول مسجد جامع',
      isAnonymous: true,
      startsAtJalali: '1405/09/01',
      endsAtJalali: '1406/12/29',
      questions: [
        { questionText: 'امتیاز برنامه', questionType: 'RATING', isRequired: true },
        {
          questionText: 'کیفیت غذا',
          questionType: 'SINGLE_CHOICE',
          options: ['عالی', 'خوب'],
          isRequired: true,
        },
      ],
    });

    // ۳. دریافت عمومی نظرسنجی فقط پرسش‌ها را دارد و هیچ آماری برنمی‌گرداند
    const publicView = await getPublicSurveyBySlug(createdMosqueSurvey.survey.publicSlug);
    expect(publicView?.questions).toHaveLength(2);
    expect((publicView as unknown as Record<string, unknown>).results).toBeUndefined();

    // ثبت یک معتکف در مسجد جامع
    await createPublicRegistration({
      firstName: 'رضا',
      lastName: 'حسینی',
      nationalCode: '0010350829',
      birthDateJalali: '1391/01/01',
      gender: 'MALE',
      mobile: '09121112233',
      parentMobile: '09121112200',
      phaseId: phase.id,
      cycleMosqueId: studentBoys.id,
    });

    const submitOut = await submitSurveyResponse(createdMosqueSurvey.survey.publicSlug, {
      nationalCode: '0010350829',
      mobile: '09121112233',
      answers: [
        { questionId: createdMosqueSurvey.questions[0].id, ratingValue: 5 },
        { questionId: createdMosqueSurvey.questions[1].id, selectedOptions: ['عالی'] },
      ],
    });
    expect(submitOut.submitted).toBe(true);

    // بررسی محرمانگی هویت (registrationId در پاسخ ناشناس null است)
    const [savedResp] = await ctx.db
      .select()
      .from(schema.surveyResponses)
      .where(eq(schema.surveyResponses.surveyId, createdMosqueSurvey.survey.id));
    expect(savedResp.registrationId).toBeNull();
    expect(savedResp.respondentHash).toBeTruthy();

    // جلوگیری از پاسخ تکراری
    await expect(
      submitSurveyResponse(createdMosqueSurvey.survey.publicSlug, {
        nationalCode: '0010350829',
        mobile: '09121112233',
        answers: [
          { questionId: createdMosqueSurvey.questions[0].id, ratingValue: 4 },
          { questionId: createdMosqueSurvey.questions[1].id, selectedOptions: ['خوب'] },
        ],
      })
    ).rejects.toMatchObject({ code: 'ALREADY_RESPONDED' });

    // ۴. مدیر مسجد جامع نتایج را دقیق می‌بیند، اما مدیر الغدیر با خطای 403 مسدود می‌شود
    const jameResults = await getSurveyResultsForAdmin(
      jameSession,
      createdMosqueSurvey.survey.id
    );
    expect(jameResults.totalResponses).toBe(1);
    expect(jameResults.questions[0].averageRating).toBe(5);
    expect(jameResults.questions[1].distribution?.[0].percent).toBe(100);

    await expect(
      getSurveyResultsForAdmin(ghadirSession, createdMosqueSurvey.survey.id)
    ).rejects.toMatchObject({ statusCode: 403, code: 'FORBIDDEN_MOSQUE_ACCESS' });

    // ۵. نظرسنجی سراسری مدیر اصلی فقط توسط مدیر اصلی قابل مشاهده است
    const countySurvey = await createSurvey(superSession, {
      scope: 'COUNTY_WIDE',
      title: 'نظرسنجی سراسری شهرستان',
      startsAtJalali: '1405/09/01',
      endsAtJalali: '1406/12/29',
      questions: [{ questionText: 'رضایت کلی', questionType: 'RATING' }],
    });

    await expect(
      getSurveyResultsForAdmin(jameSession, countySurvey.survey.id)
    ).rejects.toMatchObject({ statusCode: 403, code: 'FORBIDDEN_SURVEY_RESULTS' });

    const superCountyRes = await getSurveyResultsForAdmin(superSession, countySurvey.survey.id);
    expect(superCountyRes.totalResponses).toBe(0);
  });
});
