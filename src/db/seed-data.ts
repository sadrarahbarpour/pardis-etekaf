import { count, eq } from 'drizzle-orm';
import { getDb, schema } from '@/db';
import { hashPassword } from '@/modules/auth/password';
import {
  DEFAULT_CARD_TEMPLATE_CONFIG,
  DEFAULT_KHADEM_TEMPLATE_CONFIG,
} from '@/modules/cards/service';
import { DEFAULT_CERTIFICATE_TEXT } from '@/modules/settings/service';

export async function seedInitialData() {
  const db = getDb();

  // ۱. تنظیمات اولیه سامانه
  const existingSettings = await db.select({ cnt: count() }).from(schema.systemSettings);
  if ((existingSettings[0]?.cnt ?? 0) === 0) {
    await db.insert(schema.systemSettings).values([
      {
        key: 'systemTitle',
        value: 'سامانه جامع اعتکاف شهرستان پردیس',
        description: 'عنوان رسمی سامانه',
      },
      {
        key: 'publicBaseUrl',
        value:
          process.env.APP_BASE_URL ||
          process.env.URL ||
          process.env.RENDER_EXTERNAL_URL ||
          (process.env.SPACE_HOST ? `https://${process.env.SPACE_HOST}` : 'http://localhost:3000'),
        description: 'نشانی عمومی سامانه برای تولید QR Code',
      },
      {
        key: 'capacityMode',
        value: 'RESERVED_ON_SUBMIT',
        description: 'محاسبه ظرفیت هم‌زمان با ثبت درخواست',
      },
      {
        key: 'enableApplicantPhoto',
        value: false,
        description: 'فعال بودن بارگذاری عکس معتکف',
      },
    ]);
  }

  // ۲. فازهای شهرستان پردیس
  const phaseCount = await db.select({ cnt: count() }).from(schema.pardisPhases);
  if ((phaseCount[0]?.cnt ?? 0) === 0) {
    const phases = [
      'فاز ۱ پردیس',
      'فاز ۲ پردیس',
      'فاز ۳ پردیس',
      'فاز ۴ پردیس',
      'فاز ۵ پردیس',
      'فاز ۶ پردیس',
      'فاز ۷ پردیس',
      'فاز ۸ پردیس',
      'فاز ۹ پردیس',
      'فاز ۱۰ پردیس',
      'فاز ۱۱ پردیس',
      'بومهن و جاجرود',
      'سایر مناطق و حومه شهرستان پردیس',
    ];
    await db.insert(schema.pardisPhases).values(
      phases.map((name, idx) => ({
        name,
        sortOrder: idx + 1,
        isActive: true,
      }))
    );
  }

  // ۳. قالب پیش‌فرض کارت معتکف و خادم
  const existingTemplates = await db.select().from(schema.cardTemplates);
  if (!existingTemplates.some((t) => t.cardType === 'MOTAKAF' && t.mosqueId === null)) {
    await db.insert(schema.cardTemplates).values({
      cycleId: null,
      mosqueId: null,
      cardType: 'MOTAKAF',
      name: 'قالب پیش‌فرض شهرستان پردیس',
      config: DEFAULT_CARD_TEMPLATE_CONFIG,
      isActive: true,
    });
  }
  if (!existingTemplates.some((t) => t.cardType === 'KHADEM' && t.mosqueId === null)) {
    await db.insert(schema.cardTemplates).values({
      cycleId: null,
      mosqueId: null,
      cardType: 'KHADEM',
      name: 'قالب پیش‌فرض کارت خادمین شهرستان پردیس',
      config: DEFAULT_KHADEM_TEMPLATE_CONFIG,
      isActive: true,
    });
  }

  // ۳-ب. تنظیمات گواهی حضور و قالب‌های پیش‌فرض پیامک
  await db
    .insert(schema.systemSettings)
    .values([
      {
        key: 'certificateRequireAttendance',
        value: false,
        description: 'نیاز به تأیید حضور واقعی برای صدور گواهی مدرسه',
      },
      {
        key: 'certificateOfficialText',
        value: DEFAULT_CERTIFICATE_TEXT,
        description: 'متن رسمی گواهی حضور مدارس',
      },
    ])
    .onConflictDoNothing();

  const existingSmsTplCount = await db.select({ cnt: count() }).from(schema.smsTemplates);
  if ((existingSmsTplCount[0]?.cnt ?? 0) === 0) {
    await db.insert(schema.smsTemplates).values([
      {
        key: 'REGISTRATION_SUBMITTED',
        title: 'اعلام ثبت‌نام موفق معتکف',
        bodyTemplate:
          'سلام {fullName} عزیز، ثبت‌نام شما در {mosqueName} ({cycleTitle}) ثبت شد و نتیجه بررسی را در حساب کاربری خود می‌بینید.',
      },
      {
        key: 'REGISTRATION_APPROVED_WITH_CARD',
        title: 'تأیید معتکف و ارسال لینک کارت',
        bodyTemplate:
          'سلام {fullName} عزیز، ثبت‌نام شما در {mosqueName} ({cycleTitle}) تأیید شد. کارت دیجیتال شما: {cardUrl}',
      },
      {
        key: 'REGISTRATION_REJECTED',
        title: 'اطلاع‌رسانی رد درخواست',
        bodyTemplate:
          'سلام، درخواست ثبت‌نام شما در اعتکاف پذیرفته نشد. {reason} جزئیات را در حساب کاربری ببینید.',
      },
      {
        key: 'SERVANT_SUBMITTED',
        title: 'ثبت درخواست خادم',
        bodyTemplate:
          'سلام {fullName} عزیز، درخواست خادمی شما در {mosqueName} ثبت شد و نتیجه در حساب کاربری شما نمایش داده می‌شود.',
      },
      {
        key: 'SERVANT_APPROVED_WITH_CARD',
        title: 'تأیید خادم و ارسال لینک کارت خادم',
        bodyTemplate:
          'خادم گرامی {fullName}، درخواست خدمت شما در {mosqueName} تأیید شد. لینک کارت شناسایی خادم: {cardUrl}',
      },
      {
        key: 'SURVEY_INVITATION',
        title: 'دعوت به شرکت در نظرسنجی',
        bodyTemplate:
          'معتکف گرامی، لطفاً نظر خود را درباره برنامه‌های {cycleTitle} در نشانی زیر ثبت فرمایید: {surveyUrl}',
      },
      {
        key: 'GENERAL_ANNOUNCEMENT',
        title: 'اطلاعیه عمومی ستاد اعتکاف',
        bodyTemplate: '{message}',
      },
    ]);
  }

  // ۴. مدیر اصلی و مدیران مساجد نمونه (فقط اگر کاربری وجود نداشته باشد)
  const userCount = await db.select({ cnt: count() }).from(schema.users);
  if ((userCount[0]?.cnt ?? 0) === 0) {
    const superPass = await hashPassword('Admin@1406');
    const mosquePass = await hashPassword('Mosque@1406');

    const [superAdmin, admin1, admin2] = await db
      .insert(schema.users)
      .values([
        {
          fullName: 'مدیر ستاد اعتکاف شهرستان پردیس',
          username: 'admin',
          mobile: '09120000001',
          passwordHash: superPass,
          role: 'SUPER_ADMIN',
          isActive: true,
        },
        {
          fullName: 'حجت‌الاسلام محمدی (مدیر مسجد جامع)',
          username: 'jame_admin',
          mobile: '09120000002',
          passwordHash: mosquePass,
          role: 'MOSQUE_ADMIN',
          isActive: true,
        },
        {
          fullName: 'خانم رضایی (مدیر مسجد الغدیر)',
          username: 'ghadir_admin',
          mobile: '09120000003',
          passwordHash: mosquePass,
          role: 'MOSQUE_ADMIN',
          isActive: true,
        },
      ])
      .returning();

    // ۵. مساجد نمونه
    const [mosqueJame, mosqueGhadir, mosqueNoor] = await db
      .insert(schema.mosques)
      .values([
        {
          name: 'مسجد جامع امام علی (ع)',
          address: 'پردیس، فاز ۱، میدان عدالت، بلوار امام خمینی',
          phone: '02176240001',
          isActive: true,
        },
        {
          name: 'مسجد الغدیر',
          address: 'پردیس، فاز ۲، خیابان شقایق',
          phone: '02176240002',
          isActive: true,
        },
        {
          name: 'مسجد حضرت ولیعصر (عج)',
          address: 'پردیس، فاز ۱۱، زون ۱',
          phone: '02176240003',
          isActive: true,
        },
      ])
      .returning();

    // انتساب مدیران به مساجد
    await db.insert(schema.mosqueAdmins).values([
      { userId: admin1.id, mosqueId: mosqueJame.id, isActive: true },
      { userId: admin2.id, mosqueId: mosqueGhadir.id, isActive: true },
    ]);

    // ۶. دوره فعال اعتکاف ۱۴۰۶ (با بازه ثبت‌نام باز از دیروز تا ۳۰ روز آینده)
    const now = Date.now();
    const [cycle1406] = await db
      .insert(schema.cycles)
      .values({
        title: 'اعتکاف سال ۱۴۰۶',
        jalaliYear: 1406,
        startDate: new Date(now + 40 * 24 * 60 * 60 * 1000),
        endDate: new Date(now + 43 * 24 * 60 * 60 * 1000),
        registrationStartsAt: new Date(now - 24 * 60 * 60 * 1000),
        registrationEndsAt: new Date(now + 30 * 24 * 60 * 60 * 1000),
        isActive: true,
        isArchived: false,
        description: 'مراسم معنوی اعتکاف ایام‌البیض ماه رجب سال ۱۴۰۶ شهرستان پردیس',
      })
      .returning();

    // ۷. برنامه‌های مساجد در دوره ۱۴۰۶
    await db.insert(schema.cycleMosques).values([
      {
        cycleId: cycle1406.id,
        mosqueId: mosqueJame.id,
        programType: 'STUDENT_BOYS',
        acceptedGender: 'MALE',
        minAge: 12,
        maxAge: 20,
        capacity: 120,
        feeToman: 850000,
        description: 'ویژه دانش‌آموزان و جوانان پسر ۱۲ تا ۲۰ سال همراه با برنامه‌های فرهنگی و ورزشی.',
        isActive: true,
      },
      {
        cycleId: cycle1406.id,
        mosqueId: mosqueJame.id,
        programType: 'PUBLIC_MEN',
        acceptedGender: 'MALE',
        minAge: 21,
        maxAge: 80,
        capacity: 150,
        feeToman: 950000,
        description: 'بخش عمومی برادران بالای ۲۱ سال.',
        isActive: true,
      },
      {
        cycleId: cycle1406.id,
        mosqueId: mosqueGhadir.id,
        programType: 'STUDENT_GIRLS',
        acceptedGender: 'FEMALE',
        minAge: 12,
        maxAge: 20,
        capacity: 110,
        feeToman: 850000,
        description: 'ویژه دانش‌آموزان دختر ۱۲ تا ۲۰ سال همراه با حلقه‌های معرفت و مشاوره.',
        isActive: true,
      },
      {
        cycleId: cycle1406.id,
        mosqueId: mosqueGhadir.id,
        programType: 'MOTHER_CHILD',
        acceptedGender: 'FEMALE',
        minAge: 7,
        maxAge: 14,
        capacity: 60,
        feeToman: 1100000,
        description: 'بخش ویژه مادر و فرزند (مادران همراه با فرزندان دختر ۷ تا ۱۴ سال).',
        isActive: true,
      },
      {
        cycleId: cycle1406.id,
        mosqueId: mosqueNoor.id,
        programType: 'PUBLIC_WOMEN',
        acceptedGender: 'FEMALE',
        minAge: 21,
        maxAge: 80,
        capacity: 140,
        feeToman: 900000,
        description: 'بخش عمومی خواهران مسجد حضرت ولیعصر (عج) فاز ۱۱.',
        isActive: true,
      },
    ]);

    // قالب اختصاصی نمونه برای مسجد جامع
    await db.insert(schema.cardTemplates).values({
      cycleId: cycle1406.id,
      mosqueId: mosqueJame.id,
      cardType: 'MOTAKAF',
      name: 'قالب اختصاصی مسجد جامع امام علی (ع)',
      config: {
        ...DEFAULT_CARD_TEMPLATE_CONFIG,
        primaryColor: '#0F766E',
        accentColor: '#D97706',
        headerTitle: 'مسجد جامع امام علی (ع) شهرستان پردیس',
        subtitle: 'کارت شناسایی رسمی معتکف',
      },
      isActive: true,
    });

    void superAdmin;
  }

  // اطمینان از فعال بودن حداقل یک دوره در صورت وجود
  const active = await db
    .select()
    .from(schema.cycles)
    .where(eq(schema.cycles.isActive, true))
    .limit(1);
  if (active.length === 0) {
    console.warn('[seed] No active cycle found.');
  }
}
