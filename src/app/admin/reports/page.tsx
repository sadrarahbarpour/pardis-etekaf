'use client';

import { useEffect, useState } from 'react';
import { FileSpreadsheet, FileText } from 'lucide-react';
import { PROGRAM_TYPE_LABELS } from '@/lib/labels';
import { toPersianDigits } from '@/lib/jalali';

interface ReportData {
  cycles: Array<{ id: string; title: string; isActive: boolean }>;
  selectedCycle: { id: string; title: string } | null;
  summary: {
    totalRegistrations: number;
    approvedCount: number;
    pendingCount: number;
    rejectedCount: number;
    cancelledCount: number;
    maleCount: number;
    femaleCount: number;
    totalCapacity: number;
    remainingCapacity: number;
    servantsTotal: number;
    servantsApproved: number;
    surveysCount: number;
    surveyResponsesCount: number;
  };
  mosqueBreakdown: Array<{
    id: string;
    mosqueName: string;
    programType: string;
    capacity: number;
    approvedCount: number;
    pendingCount: number;
    remainingCapacity: number;
  }>;
  ageGroups: Array<{ label: string; count: number }>;
  phaseBreakdown: Array<{ phaseName: string; count: number }>;
}

export default function AdminReportsPage() {
  const [data, setData] = useState<ReportData | null>(null);
  const [mosques, setMosques] = useState<Array<{ id: string; name: string }>>([]);
  const [cycleId, setCycleId] = useState('');
  const [mosqueId, setMosqueId] = useState('');

  async function load(cId = cycleId, mId = mosqueId) {
    const params = new URLSearchParams();
    if (cId) params.set('cycleId', cId);
    if (mId) params.set('mosqueId', mId);

    const [rRes, mRes] = await Promise.all([
      fetch(`/api/admin/reports?${params.toString()}`),
      fetch('/api/admin/mosques'),
    ]);
    const [rJson, mJson] = await Promise.all([rRes.json(), mRes.json()]);
    if (rJson.ok) {
      setData(rJson.data);
      if (!cId && rJson.data.selectedCycle?.id) setCycleId(rJson.data.selectedCycle.id);
    }
    if (mJson.ok) setMosques(mJson.data.mosques);
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function exportHref(format: 'xlsx' | 'pdf', dataset = 'registrations') {
    const p = new URLSearchParams({ format, dataset });
    if (cycleId) p.set('cycleId', cycleId);
    if (mosqueId) p.set('mosqueId', mosqueId);
    return `/api/admin/reports/export?${p.toString()}`;
  }

  const maxAgeCount = Math.max(1, ...(data?.ageGroups.map((a) => a.count) || [1]));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">گزارش‌های آماری و خروجی‌ها</h1>
          <p className="mt-1 text-sm text-slate-600">
            گزارش کامل معتکفین، تفکیک سنی و جنسیتی، آمار خادمین، نظرسنجی‌ها و خروجی Excel و PDF
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <a
            href={exportHref('xlsx', 'registrations')}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-emerald-800 px-4 text-xs font-bold text-white hover:bg-emerald-900"
          >
            <FileSpreadsheet className="h-4 w-4" aria-hidden="true" />
            <span>خروجی Excel معتکفین</span>
          </a>
          <a
            href={exportHref('xlsx', 'servants')}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-blue-900 px-4 text-xs font-bold text-white hover:bg-blue-950"
          >
            <FileSpreadsheet className="h-4 w-4" aria-hidden="true" />
            <span>خروجی Excel خادمین</span>
          </a>
          <a
            href={exportHref('pdf', 'summary')}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 text-xs font-bold text-slate-800 hover:bg-slate-50"
          >
            <FileText className="h-4 w-4" aria-hidden="true" />
            <span>خروجی PDF گزارش</span>
          </a>
        </div>
      </div>

      {data ? (
        <>
          <div className="flex flex-wrap gap-3 rounded-2xl border border-slate-200 bg-white p-4">
            <select
              aria-label="دوره"
              value={cycleId}
              onChange={(e) => {
                setCycleId(e.target.value);
                load(e.target.value, mosqueId);
              }}
              className="min-h-11 rounded-xl border border-slate-300 bg-white px-3 text-sm"
            >
              {data.cycles.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.title}
                </option>
              ))}
            </select>

            <select
              aria-label="مسجد"
              value={mosqueId}
              onChange={(e) => {
                setMosqueId(e.target.value);
                load(cycleId, e.target.value);
              }}
              className="min-h-11 rounded-xl border border-slate-300 bg-white px-3 text-sm"
            >
              <option value="">همه مساجد مجاز</option>
              {mosques.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </select>
          </div>

          <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-4 text-sm">
              <span className="text-xs text-slate-500">ثبت‌نام‌ها (تأیید / انتظار / رد)</span>
              <p className="mt-1 text-xl font-extrabold">
                {toPersianDigits(data.summary.totalRegistrations)}
              </p>
              <p className="text-xs text-slate-600">
                تأیید: {toPersianDigits(data.summary.approvedCount)} | انتظار:{' '}
                {toPersianDigits(data.summary.pendingCount)} | رد:{' '}
                {toPersianDigits(data.summary.rejectedCount)}
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-4 text-sm">
              <span className="text-xs text-slate-500">تفکیک خواهران و برادران</span>
              <p className="mt-1 text-base font-bold">
                برادران: {toPersianDigits(data.summary.maleCount)} | خواهران:{' '}
                {toPersianDigits(data.summary.femaleCount)}
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-4 text-sm">
              <span className="text-xs text-slate-500">آمار خادمین</span>
              <p className="mt-1 text-xl font-extrabold">
                {toPersianDigits(data.summary.servantsApproved)} از{' '}
                {toPersianDigits(data.summary.servantsTotal)}
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-4 text-sm">
              <span className="text-xs text-slate-500">آمار نظرسنجی‌ها</span>
              <p className="mt-1 text-xl font-extrabold">
                {toPersianDigits(data.summary.surveyResponsesCount)} پاسخ
              </p>
              <p className="text-xs text-slate-600">
                از {toPersianDigits(data.summary.surveysCount)} نظرسنجی
              </p>
            </div>
          </section>

          <div className="grid gap-6 lg:grid-cols-2">
            <section className="rounded-2xl border border-slate-200 bg-white p-5">
              <h2 className="mb-4 text-base font-bold">تفکیک گروه‌های سنی</h2>
              <div className="space-y-3 text-xs">
                {data.ageGroups.map((g) => (
                  <div key={g.label} className="space-y-1">
                    <div className="flex justify-between">
                      <span>{g.label}</span>
                      <strong>{toPersianDigits(g.count)} نفر</strong>
                    </div>
                    <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                      <div
                        className="h-full rounded-full bg-emerald-700"
                        style={{ width: `${Math.round((g.count / maxAgeCount) * 100)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </section>

            <section className="rounded-2xl border border-slate-200 bg-white p-5">
              <h2 className="mb-4 text-base font-bold">توزیع جغرافیایی بر اساس فازهای پردیس</h2>
              <div className="space-y-2 text-xs">
                {data.phaseBreakdown.length === 0 ? (
                  <p className="text-slate-500">داده‌ای ثبت نشده است.</p>
                ) : (
                  data.phaseBreakdown.map((p) => (
                    <div
                      key={p.phaseName}
                      className="flex justify-between rounded-lg bg-slate-50 px-3 py-2"
                    >
                      <span>{p.phaseName}</span>
                      <strong>{toPersianDigits(p.count)} نفر</strong>
                    </div>
                  ))
                )}
              </div>
            </section>
          </div>

          <section className="rounded-2xl border border-slate-200 bg-white p-5">
            <h2 className="mb-3 text-base font-bold">جدول تفکیکی مساجد</h2>
            <div tabIndex={0} role="region" aria-label="جدول تفکیکی مساجد" className="table-wrapper">
              <table className="w-full text-right text-sm">
                <thead className="border-b border-slate-200 text-xs text-slate-500">
                  <tr>
                    <th className="py-2.5 pl-3">مسجد</th>
                    <th className="py-2.5 px-3">برنامه</th>
                    <th className="py-2.5 px-3">ظرفیت کل</th>
                    <th className="py-2.5 px-3">تأییدشده</th>
                    <th className="py-2.5 px-3">در انتظار</th>
                    <th className="py-2.5 pr-3">باقی‌مانده</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.mosqueBreakdown.map((m) => (
                    <tr key={m.id}>
                      <td className="py-2.5 pl-3 font-bold">{m.mosqueName}</td>
                      <td className="py-2.5 px-3 text-xs">
                        {PROGRAM_TYPE_LABELS[m.programType] || m.programType}
                      </td>
                      <td className="py-2.5 px-3">{toPersianDigits(m.capacity)}</td>
                      <td className="py-2.5 px-3">{toPersianDigits(m.approvedCount)}</td>
                      <td className="py-2.5 px-3">{toPersianDigits(m.pendingCount)}</td>
                      <td className="py-2.5 pr-3 font-bold text-emerald-800">
                        {toPersianDigits(m.remainingCapacity)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      ) : null}
    </div>
  );
}
