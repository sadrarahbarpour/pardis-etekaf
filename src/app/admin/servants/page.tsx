'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Check, CreditCard, Search, Trash2, X } from 'lucide-react';
import { StatusBadge } from '@/components/PublicHeader';
import { GENDER_LABELS } from '@/lib/labels';
import { toPersianDigits } from '@/lib/jalali';

interface ServantRow {
  id: string;
  trackingCode: string;
  mosqueName: string | null;
  firstName: string;
  lastName: string;
  nationalCode: string;
  gender: string;
  mobile: string;
  roleTitle: string;
  status: string;
  cardVerifyToken: string | null;
  cardNumber: string | null;
}

export default function AdminServantsPage() {
  const [rows, setRows] = useState<ServantRow[]>([]);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  async function load(q = search, st = status) {
    const params = new URLSearchParams();
    if (q.trim()) params.set('search', q.trim());
    if (st) params.set('status', st);
    const res = await fetch(`/api/admin/servants?${params.toString()}`);
    const json = await res.json();
    if (json.ok) setRows(json.data.servants);
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleApprove(id: string) {
    setMsg('');
    setErr('');
    const res = await fetch(`/api/admin/servants/${id}/approve`, { method: 'POST' });
    const json = await res.json();
    if (!json.ok) {
      setErr(json.error || 'تأیید انجام نشد.');
      return;
    }
    setMsg(`خادم تأیید شد و کارت خادمی ${toPersianDigits(json.data.card.cardNumber)} صادر گردید.`);
    await load();
  }

  async function handleReject(id: string) {
    const reason = window.prompt('علت رد درخواست خادم (اختیاری):');
    if (reason === null) return;
    await fetch(`/api/admin/servants/${id}/reject`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ reason }),
    });
    await load();
  }

  async function handleDelete(id: string) {
    if (!window.confirm('آیا از حذف این خادم اطمینان دارید؟')) return;
    await fetch(`/api/admin/servants/${id}`, { method: 'DELETE' });
    await load();
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900">مدیریت خادمین مساجد</h1>
        <p className="mt-1 text-sm text-slate-600">
          بررسی درخواست‌های خدمت و صدور کارت شناسایی اختصاصی خادم
        </p>
      </div>

      {msg ? (
        <div className="rounded-xl border border-emerald-300 bg-emerald-50 p-3 text-sm text-emerald-950">
          {msg}
        </div>
      ) : null}
      {err ? (
        <div className="rounded-xl border border-red-300 bg-red-50 p-3 text-sm text-red-900">
          {err}
        </div>
      ) : null}

      <search>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            load();
          }}
          className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:grid-cols-3"
        >
          <input
            type="search"
            placeholder="نام، کد ملی، مسئولیت یا کد پیگیری"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="min-h-11 rounded-xl border border-slate-300 px-3 text-sm"
          />
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            className="min-h-11 rounded-xl border border-slate-300 bg-white px-3 text-sm"
          >
            <option value="">همه وضعیت‌ها</option>
            <option value="PENDING">در انتظار تأیید</option>
            <option value="APPROVED">تأییدشده</option>
            <option value="REJECTED">ردشده</option>
          </select>
          <button
            type="submit"
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-emerald-800 px-4 text-sm font-bold text-white"
          >
            <Search className="h-4 w-4" aria-hidden="true" />
            <span>جست‌وجو</span>
          </button>
        </form>
      </search>

      <div className="rounded-2xl border border-slate-200 bg-white p-4">
        <div tabIndex={0} role="region" aria-label="فهرست خادمین" className="table-wrapper">
          <table className="w-full text-right text-sm">
            <thead className="border-b border-slate-200 text-xs text-slate-500">
              <tr>
                <th className="py-2.5 pl-3">کد پیگیری</th>
                <th className="py-2.5 px-3">نام و جنسیت</th>
                <th className="py-2.5 px-3">مسجد و مسئولیت</th>
                <th className="py-2.5 px-3">کد ملی / تماس</th>
                <th className="py-2.5 px-3">وضعیت</th>
                <th className="py-2.5 pr-3">عملیات</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((r) => (
                <tr key={r.id}>
                  <td className="py-3 pl-3 font-mono text-xs font-bold" dir="ltr">
                    {toPersianDigits(r.trackingCode)}
                  </td>
                  <td className="py-3 px-3">
                    <p className="font-bold">
                      {r.firstName} {r.lastName}
                    </p>
                    <p className="text-xs text-slate-500">{GENDER_LABELS[r.gender]}</p>
                  </td>
                  <td className="py-3 px-3 text-xs">
                    <p className="font-semibold">{r.mosqueName || 'سراسری'}</p>
                    <p className="text-blue-900">{r.roleTitle}</p>
                  </td>
                  <td className="py-3 px-3 font-mono text-xs" dir="ltr">
                    <p>{toPersianDigits(r.nationalCode)}</p>
                    <p className="text-slate-600">{toPersianDigits(r.mobile)}</p>
                  </td>
                  <td className="py-3 px-3">
                    <StatusBadge status={r.status} />
                    {r.cardVerifyToken ? (
                      <Link
                        href={`/card/${r.cardVerifyToken}`}
                        target="_blank"
                        className="mt-1 flex items-center gap-1 text-xs font-semibold text-blue-800 hover:underline"
                      >
                        <CreditCard className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>کارت خادم</span>
                      </Link>
                    ) : null}
                  </td>
                  <td className="py-3 pr-3">
                    <div className="flex flex-wrap gap-1.5">
                      {r.status !== 'APPROVED' ? (
                        <button
                          type="button"
                          onClick={() => handleApprove(r.id)}
                          className="inline-flex min-h-9 items-center gap-1 rounded-lg bg-emerald-800 px-2.5 text-xs font-semibold text-white"
                        >
                          <Check className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>تأیید و کارت</span>
                        </button>
                      ) : null}
                      {r.status === 'PENDING' ? (
                        <button
                          type="button"
                          onClick={() => handleReject(r.id)}
                          className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-red-300 bg-red-50 px-2.5 text-xs font-semibold text-red-800"
                        >
                          <X className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>رد</span>
                        </button>
                      ) : null}
                      <button
                        type="button"
                        onClick={() => handleDelete(r.id)}
                        className="inline-flex min-h-9 items-center rounded-lg border border-slate-200 px-2 text-xs text-red-700"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
