import { and, eq, inArray, isNull } from 'drizzle-orm';
import { getDb, schema } from '@/db';
import { buildRtlExcelBuffer } from '@/lib/excel';
import { formatJalaliDate, toPersianDigits } from '@/lib/jalali';
import {
  FAMILY_ROLE_LABELS,
  GENDER_LABELS,
  PROGRAM_TYPE_LABELS,
  REGISTRATION_STATUS_LABELS,
} from '@/lib/labels';
import { renderHtmlToPdfBuffer } from '@/lib/pdf';
import { assertMosqueAccess, getAuthorizedMosqueIds } from '@/modules/auth/guards';
import type { SessionContext } from '@/modules/auth/session';
import { getActiveCycle, getCycleById, listCycles } from '@/modules/cycles/service';
import { listCycleMosquesWithStats } from '@/modules/mosques/service';
import { getSystemSettings } from '@/modules/settings/service';

function ageBucketLabel(age: number): string {
  if (age < 12) return 'زیر ۱۲ سال';
  if (age <= 15) return '۱۲ تا ۱۵ سال';
  if (age <= 20) return '۱۶ تا ۲۰ سال';
  if (age <= 30) return '۲۱ تا ۳۰ سال';
  if (age <= 45) return '۳۱ تا ۴۵ سال';
  return 'بالای ۴۵ سال';
}

export async function getComprehensiveReport(
  session: SessionContext,
  filters: { cycleId?: string; mosqueId?: string }
) {
  const db = getDb();
  const [cycles, activeCycle, settings] = await Promise.all([
    listCycles(),
    getActiveCycle(),
    getSystemSettings(),
  ]);

  const selectedCycle =
    (filters.cycleId ? await getCycleById(filters.cycleId) : null) ??
    activeCycle ??
    cycles[0] ??
    null;

  if (!selectedCycle) {
    return {
      cycles,
      selectedCycle: null,
      summary: {
        totalRegistrations: 0,
        approvedCount: 0,
        pendingCount: 0,
        rejectedCount: 0,
        cancelledCount: 0,
        maleCount: 0,
        femaleCount: 0,
        totalCapacity: 0,
        remainingCapacity: 0,
        servantsTotal: 0,
        servantsApproved: 0,
        surveysCount: 0,
        surveyResponsesCount: 0,
      },
      mosqueBreakdown: [],
      ageGroups: [],
      phaseBreakdown: [],
      registrations: [],
      servants: [],
    };
  }

  const allowedIds = getAuthorizedMosqueIds(session);
  if (filters.mosqueId) {
    assertMosqueAccess(session, filters.mosqueId);
  }

  const effectiveMosqueIds = filters.mosqueId ? [filters.mosqueId] : allowedIds;

  const regConditions = [
    eq(schema.registrations.cycleId, selectedCycle.id),
    isNull(schema.registrations.deletedAt),
  ];
  const srvConditions = [
    eq(schema.servants.cycleId, selectedCycle.id),
    isNull(schema.servants.deletedAt),
  ];

  if (effectiveMosqueIds !== null) {
    if (effectiveMosqueIds.length === 0) {
      return {
        cycles,
        selectedCycle,
        summary: {
          totalRegistrations: 0,
          approvedCount: 0,
          pendingCount: 0,
          rejectedCount: 0,
          cancelledCount: 0,
          maleCount: 0,
          femaleCount: 0,
          totalCapacity: 0,
          remainingCapacity: 0,
          servantsTotal: 0,
          servantsApproved: 0,
          surveysCount: 0,
          surveyResponsesCount: 0,
        },
        mosqueBreakdown: [],
        ageGroups: [],
        phaseBreakdown: [],
        registrations: [],
        servants: [],
      };
    }
    regConditions.push(inArray(schema.registrations.mosqueId, effectiveMosqueIds));
    srvConditions.push(inArray(schema.servants.mosqueId, effectiveMosqueIds));
  }

  const [regRows, srvRows, allMosqueStats] = await Promise.all([
    db
      .select({
        id: schema.registrations.id,
        trackingCode: schema.registrations.trackingCode,
        firstName: schema.registrations.firstName,
        lastName: schema.registrations.lastName,
        nationalCode: schema.registrations.nationalCode,
        birthDateJalali: schema.registrations.birthDateJalali,
        computedAge: schema.registrations.computedAge,
        gender: schema.registrations.gender,
        mobile: schema.registrations.mobile,
        parentMobile: schema.registrations.parentMobile,
        familyRole: schema.registrations.familyRole,
        status: schema.registrations.status,
        feeSnapshotToman: schema.registrations.feeSnapshotToman,
        isAttendanceConfirmed: schema.registrations.isAttendanceConfirmed,
        mosqueId: schema.registrations.mosqueId,
        mosqueName: schema.mosques.name,
        programType: schema.cycleMosques.programType,
        phaseName: schema.pardisPhases.name,
        createdAt: schema.registrations.createdAt,
      })
      .from(schema.registrations)
      .innerJoin(schema.mosques, eq(schema.registrations.mosqueId, schema.mosques.id))
      .innerJoin(schema.cycleMosques, eq(schema.registrations.cycleMosqueId, schema.cycleMosques.id))
      .innerJoin(schema.pardisPhases, eq(schema.registrations.phaseId, schema.pardisPhases.id))
      .where(and(...regConditions)),
    db
      .select({
        id: schema.servants.id,
        trackingCode: schema.servants.trackingCode,
        firstName: schema.servants.firstName,
        lastName: schema.servants.lastName,
        nationalCode: schema.servants.nationalCode,
        gender: schema.servants.gender,
        mobile: schema.servants.mobile,
        roleTitle: schema.servants.roleTitle,
        status: schema.servants.status,
        mosqueName: schema.mosques.name,
        createdAt: schema.servants.createdAt,
      })
      .from(schema.servants)
      .leftJoin(schema.mosques, eq(schema.servants.mosqueId, schema.mosques.id))
      .where(and(...srvConditions)),
    listCycleMosquesWithStats(selectedCycle.id, settings.capacityMode, session),
  ]);

  const mosqueStats = filters.mosqueId
    ? allMosqueStats.filter((m) => m.mosqueId === filters.mosqueId)
    : allMosqueStats;

  // آمار نظرسنجی‌ها
  const surveyConds = [eq(schema.surveys.cycleId, selectedCycle.id)];
  if (effectiveMosqueIds !== null) {
    surveyConds.push(eq(schema.surveys.scope, 'MOSQUE_ONLY'));
    surveyConds.push(inArray(schema.surveys.ownerMosqueId, effectiveMosqueIds));
  }
  const surveyRows = await db
    .select({ id: schema.surveys.id })
    .from(schema.surveys)
    .where(and(...surveyConds));

  let surveyResponsesCount = 0;
  if (surveyRows.length > 0) {
    const respRows = await db
      .select({ id: schema.surveyResponses.id })
      .from(schema.surveyResponses)
      .where(
        inArray(
          schema.surveyResponses.surveyId,
          surveyRows.map((s) => s.id)
        )
      );
    surveyResponsesCount = respRows.length;
  }

  const approvedCount = regRows.filter((r) => r.status === 'APPROVED').length;
  const pendingCount = regRows.filter((r) => r.status === 'PENDING').length;
  const rejectedCount = regRows.filter((r) => r.status === 'REJECTED').length;
  const cancelledCount = regRows.filter((r) => r.status === 'CANCELLED').length;

  const activeRegs = regRows.filter((r) => r.status !== 'REJECTED' && r.status !== 'CANCELLED');
  const maleCount = activeRegs.filter((r) => r.gender === 'MALE').length;
  const femaleCount = activeRegs.filter((r) => r.gender === 'FEMALE').length;

  const ageOrder = [
    'زیر ۱۲ سال',
    '۱۲ تا ۱۵ سال',
    '۱۶ تا ۲۰ سال',
    '۲۱ تا ۳۰ سال',
    '۳۱ تا ۴۵ سال',
    'بالای ۴۵ سال',
  ];
  const ageMap = new Map<string, number>();
  for (const label of ageOrder) ageMap.set(label, 0);
  for (const r of activeRegs) {
    const bucket = ageBucketLabel(r.computedAge);
    ageMap.set(bucket, (ageMap.get(bucket) ?? 0) + 1);
  }

  const phaseMap = new Map<string, number>();
  for (const r of activeRegs) {
    phaseMap.set(r.phaseName, (phaseMap.get(r.phaseName) ?? 0) + 1);
  }

  const totalCapacity = mosqueStats.reduce((s, m) => s + m.capacity, 0);
  const remainingCapacity = mosqueStats.reduce((s, m) => s + m.remainingCapacity, 0);

  return {
    cycles,
    selectedCycle,
    summary: {
      totalRegistrations: regRows.length,
      approvedCount,
      pendingCount,
      rejectedCount,
      cancelledCount,
      maleCount,
      femaleCount,
      totalCapacity,
      remainingCapacity,
      servantsTotal: srvRows.length,
      servantsApproved: srvRows.filter((s) => s.status === 'APPROVED').length,
      surveysCount: surveyRows.length,
      surveyResponsesCount,
    },
    mosqueBreakdown: mosqueStats,
    ageGroups: ageOrder.map((label) => ({ label, count: ageMap.get(label) ?? 0 })),
    phaseBreakdown: Array.from(phaseMap.entries()).map(([phaseName, count]) => ({
      phaseName,
      count,
    })),
    registrations: regRows,
    servants: srvRows,
  };
}

export async function exportReportExcel(
  session: SessionContext,
  filters: { cycleId?: string; mosqueId?: string; dataset?: 'summary' | 'registrations' | 'servants' }
) {
  const report = await getComprehensiveReport(session, filters);
  const dataset = filters.dataset || 'registrations';

  if (dataset === 'servants') {
    return buildRtlExcelBuffer([
      {
        name: 'فهرست خادمین',
        columns: [
          { header: 'کد پیگیری', key: 'trackingCode', width: 16 },
          { header: 'نام', key: 'firstName', width: 16 },
          { header: 'نام خانوادگی', key: 'lastName', width: 20 },
          { header: 'کد ملی', key: 'nationalCode', width: 15 },
          { header: 'جنسیت', key: 'gender', width: 12 },
          { header: 'شماره همراه', key: 'mobile', width: 15 },
          { header: 'مسجد محل خدمت', key: 'mosqueName', width: 26 },
          { header: 'مسئولیت', key: 'roleTitle', width: 22 },
          { header: 'وضعیت', key: 'status', width: 16 },
        ],
        rows: report.servants.map((s) => ({
          trackingCode: s.trackingCode,
          firstName: s.firstName,
          lastName: s.lastName,
          nationalCode: s.nationalCode,
          gender: GENDER_LABELS[s.gender] || s.gender,
          mobile: s.mobile,
          mosqueName: s.mosqueName || 'سراسری',
          roleTitle: s.roleTitle,
          status: REGISTRATION_STATUS_LABELS[s.status] || s.status,
        })),
      },
    ]);
  }

  return buildRtlExcelBuffer([
    {
      name: 'خلاصه مساجد',
      columns: [
        { header: 'نام مسجد', key: 'mosqueName', width: 28 },
        { header: 'برنامه', key: 'programType', width: 24 },
        { header: 'ظرفیت کل', key: 'capacity', width: 14 },
        { header: 'تأییدشده', key: 'approvedCount', width: 14 },
        { header: 'در انتظار', key: 'pendingCount', width: 14 },
        { header: 'باقی‌مانده', key: 'remainingCapacity', width: 14 },
      ],
      rows: report.mosqueBreakdown.map((m) => ({
        mosqueName: m.mosqueName,
        programType: PROGRAM_TYPE_LABELS[m.programType] || m.programType,
        capacity: m.capacity,
        approvedCount: m.approvedCount,
        pendingCount: m.pendingCount,
        remainingCapacity: m.remainingCapacity,
      })),
    },
    {
      name: 'فهرست معتکفین',
      columns: [
        { header: 'کد پیگیری', key: 'trackingCode', width: 16 },
        { header: 'نام', key: 'firstName', width: 16 },
        { header: 'نام خانوادگی', key: 'lastName', width: 20 },
        { header: 'کد ملی', key: 'nationalCode', width: 15 },
        { header: 'تاریخ تولد', key: 'birthDateJalali', width: 14 },
        { header: 'سن', key: 'computedAge', width: 10 },
        { header: 'جنسیت', key: 'gender', width: 12 },
        { header: 'شماره همراه', key: 'mobile', width: 15 },
        { header: 'فاز سکونت', key: 'phaseName', width: 20 },
        { header: 'مسجد', key: 'mosqueName', width: 26 },
        { header: 'برنامه', key: 'programType', width: 22 },
        { header: 'نقش خانوادگی', key: 'familyRole', width: 14 },
        { header: 'وضعیت', key: 'status', width: 16 },
      ],
      rows: report.registrations.map((r) => ({
        trackingCode: r.trackingCode,
        firstName: r.firstName,
        lastName: r.lastName,
        nationalCode: r.nationalCode,
        birthDateJalali: r.birthDateJalali,
        computedAge: r.computedAge,
        gender: GENDER_LABELS[r.gender] || r.gender,
        mobile: r.mobile,
        phaseName: r.phaseName,
        mosqueName: r.mosqueName,
        programType: PROGRAM_TYPE_LABELS[r.programType] || r.programType,
        familyRole: r.familyRole ? FAMILY_ROLE_LABELS[r.familyRole] || r.familyRole : '-',
        status: REGISTRATION_STATUS_LABELS[r.status] || r.status,
      })),
    },
  ]);
}

export async function exportReportPdf(
  session: SessionContext,
  filters: { cycleId?: string; mosqueId?: string }
) {
  const report = await getComprehensiveReport(session, filters);
  const title = report.selectedCycle?.title || 'گزارش آماری اعتکاف';

  const mosqueRowsHtml = report.mosqueBreakdown
    .map(
      (m) => `
      <tr>
        <td>${m.mosqueName}</td>
        <td>${PROGRAM_TYPE_LABELS[m.programType] || m.programType}</td>
        <td>${toPersianDigits(m.capacity)}</td>
        <td>${toPersianDigits(m.approvedCount)}</td>
        <td>${toPersianDigits(m.pendingCount)}</td>
        <td>${toPersianDigits(m.remainingCapacity)}</td>
      </tr>
    `
    )
    .join('');

  const ageRowsHtml = report.ageGroups
    .map((g) => `<tr><td>${g.label}</td><td>${toPersianDigits(g.count)} نفر</td></tr>`)
    .join('');

  const html = `
    <style>
      @page { size: A4 portrait; margin: 14mm; }
      h1 { font-size: 18px; color: #065f46; margin: 0 0 6px; }
      h2 { font-size: 14px; color: #0f172a; margin: 18px 0 8px; border-bottom: 1px solid #cbd5e1; padding-bottom: 4px; }
      .meta { font-size: 11px; color: #475569; margin-bottom: 14px; }
      .kpis { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; margin-bottom: 14px; }
      .kpi { border: 1px solid #cbd5e1; border-radius: 6px; padding: 8px; background: #f8fafc; font-size: 11px; }
      .kpi strong { display: block; font-size: 15px; color: #065f46; margin-top: 3px; }
      table { width: 100%; border-collapse: collapse; font-size: 11px; }
      th, td { border: 1px solid #cbd5e1; padding: 6px 8px; text-align: right; }
      th { background: #065f46; color: #ffffff; }
    </style>
    <h1>گزارش آماری سامانه جامع اعتکاف شهرستان پردیس</h1>
    <div class="meta">دوره: ${title} | تاریخ تهیه گزارش: ${formatJalaliDate(new Date())}</div>

    <div class="kpis">
      <div class="kpi">کل ثبت‌نام‌ها<strong>${toPersianDigits(report.summary.totalRegistrations)}</strong></div>
      <div class="kpi">تأییدشده<strong>${toPersianDigits(report.summary.approvedCount)}</strong></div>
      <div class="kpi">در انتظار بررسی<strong>${toPersianDigits(report.summary.pendingCount)}</strong></div>
      <div class="kpi">باقی‌مانده از کل ظرفیت<strong>${toPersianDigits(report.summary.remainingCapacity)} از ${toPersianDigits(report.summary.totalCapacity)}</strong></div>
      <div class="kpi">معتکفین برادر<strong>${toPersianDigits(report.summary.maleCount)}</strong></div>
      <div class="kpi">معتکفین خواهر<strong>${toPersianDigits(report.summary.femaleCount)}</strong></div>
      <div class="kpi">خادمین تأییدشده<strong>${toPersianDigits(report.summary.servantsApproved)} از ${toPersianDigits(report.summary.servantsTotal)}</strong></div>
      <div class="kpi">پاسخ‌های نظرسنجی<strong>${toPersianDigits(report.summary.surveyResponsesCount)}</strong></div>
    </div>

    <h2>وضعیت مساجد و برنامه‌ها</h2>
    <table>
      <thead>
        <tr>
          <th>نام مسجد</th>
          <th>نوع برنامه</th>
          <th>ظرفیت کل</th>
          <th>تأییدشده</th>
          <th>در انتظار</th>
          <th>باقی‌مانده</th>
        </tr>
      </thead>
      <tbody>${mosqueRowsHtml || '<tr><td colspan="6">داده‌ای ثبت نشده است.</td></tr>'}</tbody>
    </table>

    <h2>تفکیک گروه‌های سنی</h2>
    <table>
      <thead><tr><th>گروه سنی</th><th>تعداد</th></tr></thead>
      <tbody>${ageRowsHtml}</tbody>
    </table>
  `;

  return renderHtmlToPdfBuffer(html, `گزارش آماری ${title}`);
}
