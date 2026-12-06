import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { eq } from 'drizzle-orm';
import { schema } from '@/db';
import type { SessionContext } from '@/modules/auth/session';
import {
  issueOrGetCertificate,
  renderCertificatePdf,
  toggleAttendanceConfirmation,
} from '@/modules/certificates/service';
import { approveRegistration, createPublicRegistration } from '@/modules/registrations/service';
import {
  exportReportExcel,
  exportReportPdf,
  getComprehensiveReport,
} from '@/modules/reports/service';
import { updateSystemSettings } from '@/modules/settings/service';
import { sendBulkSmsAnnouncement } from '@/modules/sms';
import { createTestDatabase } from '../helpers/test-db';

describe('گواهی حضور PDF مدارس، پیامک گروهی و گزارش‌های آماری Excel و PDF', () => {
  let ctx: Awaited<ReturnType<typeof createTestDatabase>>;

  beforeEach(async () => {
    ctx = await createTestDatabase();
  });

  afterEach(async () => {
    await ctx.cleanup();
  });

  it('گواهی حضور را در هر دو حالت تأیید و با PDF معتبر صادر می‌کند و خروجی اکسل/PDF گزارش‌ها را می‌سازد', async () => {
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
      sessionId: 's-super',
      userId: superUser.id,
      fullName: superUser.fullName,
      username: superUser.username,
      role: 'SUPER_ADMIN',
      mosqueIds: [],
      mosques: [],
    };
    const jameSession: SessionContext = {
      sessionId: 's-jame',
      userId: jameUser.id,
      fullName: jameUser.fullName,
      username: jameUser.username,
      role: 'MOSQUE_ADMIN',
      mosqueIds: [jame.id],
      mosques: [{ id: jame.id, name: jame.name }],
    };
    const ghadirSession: SessionContext = {
      sessionId: 's-ghadir',
      userId: ghadirUser.id,
      fullName: ghadirUser.fullName,
      username: ghadirUser.username,
      role: 'MOSQUE_ADMIN',
      mosqueIds: [ghadir.id],
      mosques: [{ id: ghadir.id, name: ghadir.name }],
    };

    const reg = await createPublicRegistration({
      firstName: 'سینا',
      lastName: 'باقری',
      nationalCode: '0010350829',
      birthDateJalali: '1391/01/01',
      gender: 'MALE',
      mobile: '09124445566',
      parentMobile: '09124445500',
      phaseId: phase.id,
      cycleMosqueId: studentBoys.id,
    });

    // پیش از تأیید ثبت‌نام نباید گواهی صادر شود
    await expect(issueOrGetCertificate(reg.registration.id, jameSession)).rejects.toMatchObject({
      code: 'REGISTRATION_NOT_APPROVED',
    });

    await approveRegistration(reg.registration.id, jameSession, 'http://localhost:3000');

    // فعال‌سازی الزام حضور واقعی در تنظیمات
    await updateSystemSettings({ certificateRequireAttendance: true }, superUser.id);
    await expect(issueOrGetCertificate(reg.registration.id, jameSession)).rejects.toMatchObject({
      code: 'ATTENDANCE_NOT_CONFIRMED',
    });

    // تأیید حضور واقعی و صدور گواهی + تولید واقعی PDF
    await toggleAttendanceConfirmation(reg.registration.id, true, jameSession);
    const cert = await issueOrGetCertificate(reg.registration.id, jameSession);
    expect(cert.certificateNumber).toMatch(/^CERT-1406-\d{6}$/);

    const pdfRes = await renderCertificatePdf(cert.id, jameSession);
    expect(pdfRes.buffer.subarray(0, 5).toString('ascii')).toBe('%PDF-');
    expect(pdfRes.buffer.length).toBeGreaterThan(5000);

    // ارسال پیامک گروهی برای مسجد جامع
    const smsRes = await sendBulkSmsAnnouncement(jameSession, {
      cycleId: reg.registration.cycleId,
      audience: 'APPROVED_MOTAKAF',
      messageBody: 'معتکف گرامی، ساعت پذیرش ۸ صبح است.',
    });
    expect(smsRes.totalRecipients).toBe(1);
    expect(smsRes.sentCount).toBe(1);

    // بررسی آمار گزارش برای مدیر جامع در برابر مدیر الغدیر
    const jameReport = await getComprehensiveReport(jameSession, {});
    expect(jameReport.summary.approvedCount).toBe(1);
    expect(jameReport.summary.maleCount).toBe(1);

    const ghadirReport = await getComprehensiveReport(ghadirSession, {});
    expect(ghadirReport.summary.totalRegistrations).toBe(0);

    // تولید واقعی فایل Excel و PDF گزارش
    const xlsxBuf = await exportReportExcel(jameSession, { dataset: 'registrations' });
    expect(xlsxBuf.subarray(0, 2).toString('ascii')).toBe('PK');

    const reportPdfBuf = await exportReportPdf(superSession, {});
    expect(reportPdfBuf.subarray(0, 5).toString('ascii')).toBe('%PDF-');
  });
});
