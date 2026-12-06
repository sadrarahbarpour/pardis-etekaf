import crypto from 'node:crypto';
import { and, desc, eq, inArray, isNull } from 'drizzle-orm';
import { getDb, schema } from '@/db';
import { AppError } from '@/lib/http';
import { formatJalaliDate, toPersianDigits } from '@/lib/jalali';
import { renderHtmlToPdfBuffer } from '@/lib/pdf';
import { logAudit } from '@/modules/auth/audit';
import { assertMosqueAccess, getAuthorizedMosqueIds } from '@/modules/auth/guards';
import type { SessionContext } from '@/modules/auth/session';
import { getSystemSettings } from '@/modules/settings/service';

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export async function toggleAttendanceConfirmation(
  registrationId: string,
  confirmed: boolean,
  session: SessionContext
) {
  const db = getDb();
  const [reg] = await db
    .select()
    .from(schema.registrations)
    .where(and(eq(schema.registrations.id, registrationId), isNull(schema.registrations.deletedAt)))
    .limit(1);

  if (!reg) throw new AppError('پرونده ثبت‌نام یافت نشد.', 404, 'NOT_FOUND');
  assertMosqueAccess(session, reg.mosqueId);

  const [updated] = await db
    .update(schema.registrations)
    .set({ isAttendanceConfirmed: confirmed, updatedAt: new Date() })
    .where(eq(schema.registrations.id, reg.id))
    .returning();

  await logAudit({
    session,
    mosqueId: reg.mosqueId,
    action: confirmed ? 'ATTENDANCE_CONFIRMED' : 'ATTENDANCE_UNCONFIRMED',
    entityType: 'registration',
    entityId: reg.id,
  });

  return updated;
}

export async function issueOrGetCertificate(registrationId: string, session: SessionContext) {
  const db = getDb();
  const settings = await getSystemSettings();

  const [reg] = await db
    .select()
    .from(schema.registrations)
    .where(and(eq(schema.registrations.id, registrationId), isNull(schema.registrations.deletedAt)))
    .limit(1);

  if (!reg) throw new AppError('پرونده ثبت‌نام یافت نشد.', 404, 'NOT_FOUND');
  assertMosqueAccess(session, reg.mosqueId);

  if (reg.status !== 'APPROVED') {
    throw new AppError(
      'گواهی حضور فقط برای ثبت‌نام‌های تأییدشده قابل صدور است.',
      400,
      'REGISTRATION_NOT_APPROVED'
    );
  }

  if (settings.certificateRequireAttendance && !reg.isAttendanceConfirmed) {
    throw new AppError(
      'مطابق تنظیمات سامانه، ابتدا باید حضور واقعی معتکف در مسجد تأیید شود.',
      400,
      'ATTENDANCE_NOT_CONFIRMED'
    );
  }

  const existing = await db
    .select()
    .from(schema.certificates)
    .where(eq(schema.certificates.registrationId, reg.id))
    .limit(1);

  if (existing[0]) {
    return existing[0];
  }

  const [cycle] = await db
    .select()
    .from(schema.cycles)
    .where(eq(schema.cycles.id, reg.cycleId))
    .limit(1);

  const certNum = `CERT-${cycle.jalaliYear}-${crypto.randomInt(100000, 999999)}`;

  const [created] = await db
    .insert(schema.certificates)
    .values({
      cycleId: reg.cycleId,
      mosqueId: reg.mosqueId,
      registrationId: reg.id,
      certificateNumber: certNum,
      officialText: settings.certificateOfficialText,
      issuedBy: session.userId,
    })
    .returning();

  await logAudit({
    session,
    mosqueId: reg.mosqueId,
    action: 'CERTIFICATE_ISSUED',
    entityType: 'certificate',
    entityId: created.id,
    afterData: { certificateNumber: created.certificateNumber, registrationId: reg.id },
  });

  return created;
}

export async function listEligibleRegistrationsForCertificates(
  session: SessionContext,
  cycleId?: string
) {
  const db = getDb();
  const allowedIds = getAuthorizedMosqueIds(session);

  const conditions = [
    isNull(schema.registrations.deletedAt),
    eq(schema.registrations.status, 'APPROVED'),
  ];
  if (allowedIds !== null) {
    if (allowedIds.length === 0) return [];
    conditions.push(inArray(schema.registrations.mosqueId, allowedIds));
  }
  if (cycleId) {
    conditions.push(eq(schema.registrations.cycleId, cycleId));
  }

  return db
    .select({
      registrationId: schema.registrations.id,
      trackingCode: schema.registrations.trackingCode,
      firstName: schema.registrations.firstName,
      lastName: schema.registrations.lastName,
      nationalCode: schema.registrations.nationalCode,
      computedAge: schema.registrations.computedAge,
      isAttendanceConfirmed: schema.registrations.isAttendanceConfirmed,
      mosqueName: schema.mosques.name,
      cycleTitle: schema.cycles.title,
      certificateId: schema.certificates.id,
      certificateNumber: schema.certificates.certificateNumber,
      issuedAt: schema.certificates.issuedAt,
    })
    .from(schema.registrations)
    .innerJoin(schema.mosques, eq(schema.registrations.mosqueId, schema.mosques.id))
    .innerJoin(schema.cycles, eq(schema.registrations.cycleId, schema.cycles.id))
    .leftJoin(schema.certificates, eq(schema.certificates.registrationId, schema.registrations.id))
    .where(and(...conditions))
    .orderBy(desc(schema.registrations.createdAt));
}

export async function renderCertificatePdf(certificateId: string, session: SessionContext) {
  const db = getDb();
  const rows = await db
    .select({
      id: schema.certificates.id,
      certificateNumber: schema.certificates.certificateNumber,
      officialText: schema.certificates.officialText,
      issuedAt: schema.certificates.issuedAt,
      mosqueId: schema.certificates.mosqueId,
      mosqueName: schema.mosques.name,
      mosqueAddress: schema.mosques.address,
      cycleTitle: schema.cycles.title,
      startDate: schema.cycles.startDate,
      endDate: schema.cycles.endDate,
      firstName: schema.registrations.firstName,
      lastName: schema.registrations.lastName,
      nationalCode: schema.registrations.nationalCode,
    })
    .from(schema.certificates)
    .innerJoin(schema.mosques, eq(schema.certificates.mosqueId, schema.mosques.id))
    .innerJoin(schema.cycles, eq(schema.certificates.cycleId, schema.cycles.id))
    .innerJoin(schema.registrations, eq(schema.certificates.registrationId, schema.registrations.id))
    .where(eq(schema.certificates.id, certificateId))
    .limit(1);

  const cert = rows[0];
  if (!cert) throw new AppError('گواهی مورد نظر یافت نشد.', 404, 'NOT_FOUND');
  assertMosqueAccess(session, cert.mosqueId);

  const fullName = escapeHtml(`${cert.firstName} ${cert.lastName}`);
  const mosqueName = escapeHtml(cert.mosqueName);
  const cycleTitle = escapeHtml(cert.cycleTitle);
  const officialText = escapeHtml(cert.officialText);
  const certNumberFa = toPersianDigits(cert.certificateNumber);
  const nationalCodeFa = toPersianDigits(cert.nationalCode);
  const issueDateFa = formatJalaliDate(cert.issuedAt);
  const periodFa = `${formatJalaliDate(cert.startDate)} لغایت ${formatJalaliDate(cert.endDate)}`;

  const html = `
    <style>
      @page { size: A4 landscape; margin: 12mm; }
      .sheet {
        width: 100%;
        min-height: 178mm;
        border: 4px double #065f46;
        padding: 14mm 18mm;
        display: flex;
        flex-direction: column;
        justify-content: space-between;
        position: relative;
      }
      .inner-border {
        border: 1px solid #b45309;
        padding: 10mm 14mm;
        flex: 1;
        display: flex;
        flex-direction: column;
        justify-content: space-between;
      }
      .top-bar {
        display: flex;
        justify-content: space-between;
        align-items: flex-start;
        border-bottom: 2px solid #e2e8f0;
        padding-bottom: 10px;
      }
      .bismillah {
        text-align: center;
        font-size: 14px;
        font-weight: 700;
        color: #065f46;
      }
      .title-block {
        text-align: center;
      }
      .title-block h1 {
        margin: 4px 0 2px;
        font-size: 22px;
        font-weight: 700;
        color: #065f46;
      }
      .title-block p {
        margin: 0;
        font-size: 13px;
        color: #475569;
      }
      .meta-box {
        font-size: 12px;
        line-height: 1.9;
        text-align: left;
      }
      .body-content {
        margin: 18px 0;
        font-size: 15px;
        line-height: 2.2;
        text-align: justify;
      }
      .highlight-grid {
        display: grid;
        grid-template-columns: repeat(2, 1fr);
        gap: 10px 24px;
        background: #f8fafc;
        border: 1px solid #cbd5e1;
        border-radius: 8px;
        padding: 12px 16px;
        margin: 14px 0;
        font-size: 14px;
      }
      .signatures {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 40px;
        margin-top: 22px;
        padding-top: 12px;
      }
      .sig-box {
        border: 1px dashed #94a3b8;
        border-radius: 8px;
        height: 30mm;
        padding: 8px 14px;
        text-align: center;
        font-size: 13px;
        font-weight: 700;
        color: #334155;
      }
    </style>
    <div class="sheet">
      <div class="inner-border">
        <div>
          <div class="bismillah">بسمه تعالی</div>
          <div class="top-bar">
            <div class="meta-box" style="text-align: right;">
              <div><strong>ستاد اعتکاف شهرستان پردیس</strong></div>
              <div>${mosqueName}</div>
            </div>
            <div class="title-block">
              <h1>گواهی حضور در مراسم اعتکاف</h1>
              <p>ویژه ارائه به مدارس و مراکز آموزشی</p>
            </div>
            <div class="meta-box">
              <div>شماره گواهی: <strong>${certNumberFa}</strong></div>
              <div>تاریخ صدور: <strong>${issueDateFa}</strong></div>
            </div>
          </div>

          <div class="body-content">
            <p><strong>مدیریت محترم آموزشگاه / دبیرستان</strong></p>
            <p>با سلام و احترام؛</p>
            <p>${officialText}</p>

            <div class="highlight-grid">
              <div>نام و نام خانوادگی: <strong>${fullName}</strong></div>
              <div>کد ملی: <strong>${nationalCodeFa}</strong></div>
              <div>مسجد محل اعتکاف: <strong>${mosqueName}</strong></div>
              <div>عنوان دوره: <strong>${cycleTitle}</strong></div>
              <div style="grid-column: span 2;">تاریخ برگزاری اعتکاف: <strong>${periodFa}</strong></div>
            </div>
          </div>
        </div>

        <div class="signatures">
          <div class="sig-box">محل مهر فیزیکی مسجد</div>
          <div class="sig-box">نام و امضای مسئول محترم مسجد</div>
        </div>
      </div>
    </div>
  `;

  const buffer = await renderHtmlToPdfBuffer(html, `گواهی حضور ${cert.certificateNumber}`);
  return { buffer, certificateNumber: cert.certificateNumber };
}
