'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Building2, CheckCircle2, Clock, CreditCard, QrCode, Users, XCircle } from 'lucide-react';
import { StatusBadge } from '@/components/PublicHeader';
import { PROGRAM_TYPE_LABELS } from '@/lib/labels';
import { formatJalaliDateTime, toPersianDigits } from '@/lib/jalali';

interface DashboardData {
  cycles: Array<{ id: string; title: string; jalaliYear: number; isActive: boolean }>;
  selectedCycle: { id: string; title: string; jalaliYear: number } | null;
  summary: {
    totalRegistrations: number;
    pendingCount: number;
    approvedCount: number;
    rejectedCount: number;
    totalCapacity: number;
    remainingCapacity: number;
    issuedCardsCount: number;
  };
  mosqueStats: Array<{
    id: string;
    mosqueName: string;
    programType: string;
    capacity: number;
    pendingCount: number;
    approvedCount: number;
    remainingCapacity: number;
  }>;
  recentRegistrations: Array<{
    id: string;
    trackingCode: string;
    firstName: string;
    lastName: string;
    status: string;
    mosqueName: string;
    createdAt: string;
  }>;
  publicBaseUrl: string;
}

export default function AdminDashboardPage() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [selectedCycleId, setSelectedCycleId] = useState('');
  const [loading, setLoading] = useState(true);

  async function load(cycleId?: string) {
    setLoading(true);
    try {
      const q = cycleId ? `?cycleId=${encodeURIComponent(cycleId)}` : '';
      const res = await fetch(`/api/admin/dashboard${q}`);
      const json = await res.json();
      if (json.ok) {
        setData(json.data);
        if (!cycleId && json.data.selectedCycle?.id) {
          setSelectedCycleId(json.data.selectedCycle.id);
        }
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  function handleCycleChange(id: string) {
    setSelectedCycleId(id);
    load(id);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">داشبورد مدیریت اعتکاف</h1>
          <p className="mt-1 text-sm text-slate-600">
            نمای کلی ثبت‌نام‌ها، وضعیت ظرفیت مساجد و کارت‌های صادرشده
          </p>
        </div>

        {data?.cycles?.length ? (
          <div className="flex items-center gap-2">
            <label htmlFor="cycleSelect" className="text-xs font-semibold text-slate-600">
              انتخاب دوره:
            </label>
            <select
              id="cycleSelect"
              value={selectedCycleId}
              onChange={(e) => handleCycleChange(e.target.value)}
              className="min-h-11 rounded-xl border border-slate-300 bg-white px-3 text-sm font-medium"
            >
              {data.cycles.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.title} {c.isActive ? '(فعال)' : ''}
                </option>
              ))}
            </select>
          </div>
        ) : null}
      </div>

      {loading && !data ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
          در حال دریافت آمار...
        </div>
      ) : data ? (
        <>
          <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
            <div className="rounded-2xl border border-slate-200 bg-white p-4">
              <div className="flex items-center justify-between text-slate-500">
                <span className="text-xs font-medium">کل ثبت‌نام‌ها</span>
                <Users className="h-5 w-5 text-emerald-700" aria-hidden="true" />
              </div>
              <p className="mt-2 text-2xl font-extrabold text-slate-900">
                {toPersianDigits(data.summary.totalRegistrations)}
              </p>
            </div>
            <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-4">
              <div className="flex items-center justify-between text-amber-800">
                <span className="text-xs font-medium">در انتظار تأیید</span>
                <Clock className="h-5 w-5" aria-hidden="true" />
              </div>
              <p className="mt-2 text-2xl font-extrabold text-amber-950">
                {toPersianDigits(data.summary.pendingCount)}
              </p>
            </div>
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4">
              <div className="flex items-center justify-between text-emerald-800">
                <span className="text-xs font-medium">تأییدشده</span>
                <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
              </div>
              <p className="mt-2 text-2xl font-extrabold text-emerald-950">
                {toPersianDigits(data.summary.approvedCount)}
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-4">
              <div className="flex items-center justify-between text-slate-500">
                <span className="text-xs font-medium">ردشده</span>
                <XCircle className="h-5 w-5 text-red-600" aria-hidden="true" />
              </div>
              <p className="mt-2 text-2xl font-extrabold text-slate-900">
                {toPersianDigits(data.summary.rejectedCount)}
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-4">
              <div className="flex items-center justify-between text-slate-500">
                <span className="text-xs font-medium">ظرفیت باقی‌مانده / کل</span>
                <CreditCard className="h-5 w-5 text-emerald-700" aria-hidden="true" />
              </div>
              <p className="mt-2 text-xl font-extrabold text-slate-900">
                {toPersianDigits(data.summary.remainingCapacity)} /{' '}
                {toPersianDigits(data.summary.totalCapacity)}
              </p>
            </div>
          </section>

          <div className="grid gap-6 lg:grid-cols-[1.5fr_1fr]">
            <section className="rounded-2xl border border-slate-200 bg-white p-5">
              <div className="mb-4 flex items-center justify-between">
                <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
                  <Building2 className="h-5 w-5 text-emerald-800" aria-hidden="true" />
                  <span>وضعیت ظرفیت برنامه‌های مساجد</span>
                </h2>
                <Link
                  href="/admin/registrations"
                  className="text-xs font-semibold text-emerald-800 hover:underline"
                >
                  بررسی درخواست‌ها
                </Link>
              </div>

              <div tabIndex={0} role="region" aria-label="جدول ظرفیت مساجد" className="table-wrapper">
                <table className="w-full text-right text-sm">
                  <thead className="border-b border-slate-200 text-xs text-slate-500">
                    <tr>
                      <th className="py-2.5 pl-3">مسجد</th>
                      <th className="py-2.5 px-3">برنامه</th>
                      <th className="py-2.5 px-3">در انتظار</th>
                      <th className="py-2.5 px-3">تأییدشده</th>
                      <th className="py-2.5 pr-3">باقی‌مانده</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {data.mosqueStats.map((m) => (
                      <tr key={m.id}>
                        <td className="py-3 pl-3 font-semibold">{m.mosqueName}</td>
                        <td className="py-3 px-3 text-xs text-slate-600">
                          {PROGRAM_TYPE_LABELS[m.programType] || m.programType}
                        </td>
                        <td className="py-3 px-3">{toPersianDigits(m.pendingCount)}</td>
                        <td className="py-3 px-3">{toPersianDigits(m.approvedCount)}</td>
                        <td className="py-3 pr-3 font-bold text-emerald-800">
                          {toPersianDigits(m.remainingCapacity)} از {toPersianDigits(m.capacity)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            <div className="space-y-6">
              <section className="rounded-2xl border border-slate-200 bg-white p-5">
                <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
                  <QrCode className="h-5 w-5 text-emerald-800" aria-hidden="true" />
                  <span>لینک و QR Code ثبت‌نام عمومی</span>
                </h2>
                <div className="mt-4 flex items-center gap-4">
                  <img
                    src="/api/public/qr?format=svg"
                    alt="QR Code ثبت‌نام عمومی"
                    className="h-24 w-24 rounded-xl border border-slate-200 p-1"
                  />
                  <div className="min-w-0 space-y-2 text-xs">
                    <p className="break-all font-mono text-slate-700" dir="ltr">
                      {data.publicBaseUrl}/register
                    </p>
                    <a
                      href="/api/public/qr?format=png"
                      download="pardis-etekaf-qr.png"
                      className="inline-flex min-h-9 items-center rounded-lg bg-emerald-800 px-3 font-semibold text-white hover:bg-emerald-900"
                    >
                      دانلود تصویر QR
                    </a>
                  </div>
                </div>
              </section>

              <section className="rounded-2xl border border-slate-200 bg-white p-5">
                <h2 className="mb-3 text-base font-bold text-slate-900">آخرین درخواست‌های ثبت‌نام</h2>
                <div className="space-y-2.5">
                  {data.recentRegistrations.length === 0 ? (
                    <p className="text-xs text-slate-500">هنوز درخواستی ثبت نشده است.</p>
                  ) : (
                    data.recentRegistrations.map((r) => (
                      <div
                        key={r.id}
                        className="flex items-center justify-between gap-2 rounded-xl border border-slate-100 bg-slate-50 p-3 text-xs"
                      >
                        <div>
                          <p className="font-bold text-slate-900">
                            {r.firstName} {r.lastName}
                          </p>
                          <p className="text-slate-500">
                            {r.mosqueName} • {formatJalaliDateTime(r.createdAt)}
                          </p>
                        </div>
                        <StatusBadge status={r.status} />
                      </div>
                    ))
                  )}
                </div>
              </section>
            </div>
          </div>
        </>
      ) : null}
    </div>
  );
}
