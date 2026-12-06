'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  Check,
  CreditCard,
  Edit3,
  Loader2,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { StatusBadge } from '@/components/PublicHeader';
import { FAMILY_ROLE_LABELS, GENDER_LABELS, PROGRAM_TYPE_LABELS } from '@/lib/labels';
import { formatToman, toPersianDigits } from '@/lib/jalali';

interface RegistrationRow {
  id: string;
  trackingCode: string;
  mosqueId: string;
  mosqueName: string;
  programType: string;
  firstName: string;
  lastName: string;
  nationalCode: string;
  birthDateJalali: string;
  computedAge: number;
  gender: string;
  mobile: string;
  parentMobile: string | null;
  phaseName: string;
  familyGroupId: string | null;
  familyRole: string | null;
  extraInfo: Record<string, unknown>;
  status: string;
  statusReason: string | null;
  feeSnapshotToman: number;
  cardVerifyToken: string | null;
  cardNumber: string | null;
}

export default function AdminRegistrationsPage() {
  const [rows, setRows] = useState<RegistrationRow[]>([]);
  const [cycles, setCycles] = useState<Array<{ id: string; title: string; isActive: boolean }>>([]);
  const [mosques, setMosques] = useState<Array<{ id: string; name: string }>>([]);

  const [cycleId, setCycleId] = useState('');
  const [mosqueId, setMosqueId] = useState('');
  const [status, setStatus] = useState('');
  const [search, setSearch] = useState('');

  const [loading, setLoading] = useState(true);
  const [actionBusyId, setActionBusyId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [editing, setEditing] = useState<RegistrationRow | null>(null);
  const [editFirstName, setEditFirstName] = useState('');
  const [editLastName, setEditLastName] = useState('');
  const [editMobile, setEditMobile] = useState('');
  const [editNotes, setEditNotes] = useState('');

  async function loadMetaAndRows(overrideCycleId?: string) {
    setLoading(true);
    try {
      const [cRes, mRes] = await Promise.all([
        fetch('/api/admin/cycles'),
        fetch('/api/admin/mosques'),
      ]);
      const cJson = await cRes.json();
      const mJson = await mRes.json();
      const cycleList = cJson.ok ? cJson.data.cycles : [];
      setCycles(cycleList);
      setMosques(mJson.ok ? mJson.data.mosques : []);

      const activeCycle =
        overrideCycleId ||
        cycleId ||
        cycleList.find((c: { isActive: boolean }) => c.isActive)?.id ||
        cycleList[0]?.id ||
        '';
      if (!cycleId && activeCycle) setCycleId(activeCycle);

      await fetchRows(activeCycle, mosqueId, status, search);
    } finally {
      setLoading(false);
    }
  }

  async function fetchRows(cId: string, mId: string, st: string, q: string) {
    const params = new URLSearchParams();
    if (cId) params.set('cycleId', cId);
    if (mId) params.set('mosqueId', mId);
    if (st) params.set('status', st);
    if (q.trim()) params.set('search', q.trim());

    const res = await fetch(`/api/admin/registrations?${params.toString()}`);
    const json = await res.json();
    if (json.ok) {
      setRows(json.data.registrations);
    }
  }

  useEffect(() => {
    loadMetaAndRows();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleFilterSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    await fetchRows(cycleId, mosqueId, status, search);
    setLoading(false);
  }

  async function handleApprove(id: string) {
    setFeedback(null);
    setActionBusyId(id);
    try {
      const res = await fetch(`/api/admin/registrations/${id}/approve`, { method: 'POST' });
      const json = await res.json();
      if (!json.ok) {
        setFeedback({ type: 'err', text: json.error || 'خطا در تأیید درخواست.' });
        return;
      }
      setFeedback({
        type: 'ok',
        text: `ثبت‌نام تأیید شد و کارت شماره ${toPersianDigits(json.data.card.cardNumber)} صادر گردید.`,
      });
      await fetchRows(cycleId, mosqueId, status, search);
    } finally {
      setActionBusyId(null);
    }
  }

  async function handleRejectOrCancel(id: string, kind: 'reject' | 'cancel') {
    const reason = window.prompt(
      kind === 'reject' ? 'علت رد درخواست را بنویسید (اختیاری):' : 'علت لغو ثبت‌نام (اختیاری):'
    );
    if (reason === null) return;
    setFeedback(null);
    setActionBusyId(id);
    try {
      const res = await fetch(`/api/admin/registrations/${id}/${kind}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason }),
      });
      const json = await res.json();
      if (!json.ok) {
        setFeedback({ type: 'err', text: json.error || 'عملیات انجام نشد.' });
        return;
      }
      setFeedback({
        type: 'ok',
        text: kind === 'reject' ? 'درخواست رد شد.' : 'ثبت‌نام لغو شد.',
      });
      await fetchRows(cycleId, mosqueId, status, search);
    } finally {
      setActionBusyId(null);
    }
  }

  async function handleSoftDelete(id: string) {
    if (!window.confirm('آیا از حذف این پرونده اطمینان دارید؟ (سوابق در بایگانی حفظ می‌شود)')) {
      return;
    }
    setActionBusyId(id);
    try {
      const res = await fetch(`/api/admin/registrations/${id}`, { method: 'DELETE' });
      const json = await res.json();
      if (!json.ok) {
        setFeedback({ type: 'err', text: json.error || 'حذف انجام نشد.' });
        return;
      }
      setFeedback({ type: 'ok', text: 'پرونده حذف و ظرفیت آزاد شد.' });
      await fetchRows(cycleId, mosqueId, status, search);
    } finally {
      setActionBusyId(null);
    }
  }

  function openEditModal(row: RegistrationRow) {
    setEditing(row);
    setEditFirstName(row.firstName);
    setEditLastName(row.lastName);
    setEditMobile(row.mobile);
    setEditNotes(typeof row.extraInfo?.notes === 'string' ? row.extraInfo.notes : '');
  }

  async function handleEditSave(e: React.FormEvent) {
    e.preventDefault();
    if (!editing) return;
    setActionBusyId(editing.id);
    try {
      const res = await fetch(`/api/admin/registrations/${editing.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          firstName: editFirstName,
          lastName: editLastName,
          mobile: editMobile,
          extraInfo: { ...(editing.extraInfo || {}), notes: editNotes },
        }),
      });
      const json = await res.json();
      if (!json.ok) {
        setFeedback({ type: 'err', text: json.error || 'خطا در ویرایش.' });
        return;
      }
      setEditing(null);
      setFeedback({ type: 'ok', text: 'اطلاعات معتکف به‌روزرسانی شد.' });
      await fetchRows(cycleId, mosqueId, status, search);
    } finally {
      setActionBusyId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900">مدیریت ثبت‌نام‌های معتکفین</h1>
        <p className="mt-1 text-sm text-slate-600">
          بررسی، ویرایش، تأیید و صدور خودکار کارت دیجیتال یا رد و لغو درخواست‌ها
        </p>
      </div>

      {feedback ? (
        <div
          role="alert"
          className={`flex items-center gap-2 rounded-xl border px-4 py-3 text-sm ${
            feedback.type === 'ok'
              ? 'border-emerald-300 bg-emerald-50 text-emerald-950'
              : 'border-red-300 bg-red-50 text-red-900'
          }`}
        >
          <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{feedback.text}</span>
        </div>
      ) : null}

      <search>
        <form
          onSubmit={handleFilterSubmit}
          className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:grid-cols-2 lg:grid-cols-5"
        >
          <select
            aria-label="دوره"
            value={cycleId}
            onChange={(e) => setCycleId(e.target.value)}
            className="min-h-11 rounded-xl border border-slate-300 bg-white px-3 text-sm"
          >
            {cycles.map((c) => (
              <option key={c.id} value={c.id}>
                {c.title}
              </option>
            ))}
          </select>

          <select
            aria-label="مسجد"
            value={mosqueId}
            onChange={(e) => setMosqueId(e.target.value)}
            className="min-h-11 rounded-xl border border-slate-300 bg-white px-3 text-sm"
          >
            <option value="">همه مساجد مجاز</option>
            {mosques.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </select>

          <select
            aria-label="وضعیت"
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            className="min-h-11 rounded-xl border border-slate-300 bg-white px-3 text-sm"
          >
            <option value="">همه وضعیت‌ها</option>
            <option value="PENDING">در انتظار تأیید</option>
            <option value="APPROVED">تأییدشده</option>
            <option value="REJECTED">ردشده</option>
            <option value="CANCELLED">لغوشده</option>
          </select>

          <input
            type="search"
            aria-label="جست‌وجو"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="نام، کد ملی، موبایل یا کد پیگیری"
            className="min-h-11 rounded-xl border border-slate-300 px-3 text-sm"
          />

          <button
            type="submit"
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-emerald-800 px-4 text-sm font-bold text-white hover:bg-emerald-900"
          >
            <Search className="h-4 w-4" aria-hidden="true" />
            <span>جست‌وجو</span>
          </button>
        </form>
      </search>

      <div className="rounded-2xl border border-slate-200 bg-white p-4">
        {loading ? (
          <div className="flex items-center justify-center gap-2 py-10 text-sm text-slate-500">
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            <span>در حال بارگذاری فهرست...</span>
          </div>
        ) : rows.length === 0 ? (
          <p className="py-8 text-center text-sm text-slate-500">هیچ ثبت‌نامی یافت نشد.</p>
        ) : (
          <div tabIndex={0} role="region" aria-label="فهرست معتکفین" className="table-wrapper">
            <table className="w-full text-right text-sm">
              <thead className="border-b border-slate-200 text-xs text-slate-500">
                <tr>
                  <th className="py-3 pl-3">کد پیگیری</th>
                  <th className="py-3 px-3">نام و مشخصات</th>
                  <th className="py-3 px-3">کد ملی / تماس</th>
                  <th className="py-3 px-3">مسجد و برنامه</th>
                  <th className="py-3 px-3">وضعیت</th>
                  <th className="py-3 pr-3">عملیات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map((r) => (
                  <tr key={r.id}>
                    <td className="py-3 pl-3 font-mono text-xs font-bold" dir="ltr">
                      {toPersianDigits(r.trackingCode)}
                    </td>
                    <td className="py-3 px-3">
                      <p className="font-bold text-slate-900">
                        {r.firstName} {r.lastName}
                      </p>
                      <p className="text-xs text-slate-500">
                        {GENDER_LABELS[r.gender]} • {toPersianDigits(r.computedAge)} سال •{' '}
                        {r.phaseName}
                        {r.familyRole ? ` • ${FAMILY_ROLE_LABELS[r.familyRole]}` : ''}
                      </p>
                    </td>
                    <td className="py-3 px-3 text-xs">
                      <p className="font-mono" dir="ltr">
                        {toPersianDigits(r.nationalCode)}
                      </p>
                      <p className="font-mono text-slate-600" dir="ltr">
                        {toPersianDigits(r.mobile)}
                      </p>
                      {r.parentMobile ? (
                        <p className="font-mono text-amber-800" dir="ltr">
                          والد: {toPersianDigits(r.parentMobile)}
                        </p>
                      ) : null}
                    </td>
                    <td className="py-3 px-3 text-xs">
                      <p className="font-semibold text-slate-900">{r.mosqueName}</p>
                      <p className="text-slate-500">
                        {PROGRAM_TYPE_LABELS[r.programType]} ({formatToman(r.feeSnapshotToman)})
                      </p>
                    </td>
                    <td className="py-3 px-3">
                      <StatusBadge status={r.status} />
                      {r.cardVerifyToken ? (
                        <Link
                          href={`/card/${r.cardVerifyToken}`}
                          target="_blank"
                          className="mt-1 flex items-center gap-1 text-xs font-semibold text-emerald-800 hover:underline"
                        >
                          <CreditCard className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>کارت</span>
                        </Link>
                      ) : null}
                    </td>
                    <td className="py-3 pr-3">
                      <div className="flex flex-wrap gap-1.5">
                        {r.status !== 'APPROVED' && r.status !== 'CANCELLED' ? (
                          <button
                            type="button"
                            disabled={actionBusyId === r.id}
                            onClick={() => handleApprove(r.id)}
                            title="تأیید و صدور کارت"
                            className="inline-flex min-h-9 items-center gap-1 rounded-lg bg-emerald-800 px-2.5 text-xs font-semibold text-white hover:bg-emerald-900"
                          >
                            <Check className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>تأیید</span>
                          </button>
                        ) : null}

                        {r.status === 'PENDING' ? (
                          <button
                            type="button"
                            disabled={actionBusyId === r.id}
                            onClick={() => handleRejectOrCancel(r.id, 'reject')}
                            className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-red-300 bg-red-50 px-2.5 text-xs font-semibold text-red-800 hover:bg-red-100"
                          >
                            <X className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>رد</span>
                          </button>
                        ) : null}

                        {r.status === 'APPROVED' ? (
                          <button
                            type="button"
                            disabled={actionBusyId === r.id}
                            onClick={() => handleRejectOrCancel(r.id, 'cancel')}
                            className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-amber-300 bg-amber-50 px-2.5 text-xs font-semibold text-amber-900 hover:bg-amber-100"
                          >
                            <span>لغو</span>
                          </button>
                        ) : null}

                        <button
                          type="button"
                          onClick={() => openEditModal(r)}
                          aria-label={`ویرایش ${r.firstName} ${r.lastName}`}
                          className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-slate-300 px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
                        >
                          <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>ویرایش</span>
                        </button>

                        <button
                          type="button"
                          disabled={actionBusyId === r.id}
                          onClick={() => handleSoftDelete(r.id)}
                          aria-label={`حذف ${r.firstName} ${r.lastName}`}
                          className="inline-flex min-h-9 items-center rounded-lg border border-slate-200 px-2 text-xs text-red-700 hover:bg-red-50"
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
        )}
      </div>

      {editing ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="edit-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
        >
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <h2 id="edit-modal-title" className="text-lg font-bold text-slate-900">
              ویرایش اطلاعات و افزودن یادداشت تکمیلی
            </h2>
            <form onSubmit={handleEditSave} className="mt-4 space-y-4">
              <div>
                <label htmlFor="editFirstName" className="mb-1 block text-xs font-medium">
                  نام
                </label>
                <input
                  id="editFirstName"
                  required
                  value={editFirstName}
                  onChange={(e) => setEditFirstName(e.target.value)}
                  className="min-h-11 w-full rounded-xl border border-slate-300 px-3 text-sm"
                />
              </div>
              <div>
                <label htmlFor="editLastName" className="mb-1 block text-xs font-medium">
                  نام خانوادگی
                </label>
                <input
                  id="editLastName"
                  required
                  value={editLastName}
                  onChange={(e) => setEditLastName(e.target.value)}
                  className="min-h-11 w-full rounded-xl border border-slate-300 px-3 text-sm"
                />
              </div>
              <div>
                <label htmlFor="editMobile" className="mb-1 block text-xs font-medium">
                  شماره همراه
                </label>
                <input
                  id="editMobile"
                  required
                  dir="ltr"
                  value={editMobile}
                  onChange={(e) => setEditMobile(e.target.value)}
                  className="min-h-11 w-full rounded-xl border border-slate-300 px-3 text-left text-sm"
                />
              </div>
              <div>
                <label htmlFor="editNotes" className="mb-1 block text-xs font-medium">
                  توضیحات تکمیلی مدیر مسجد (شماره گروه، نیازهای ویژه و...)
                </label>
                <textarea
                  id="editNotes"
                  rows={3}
                  value={editNotes}
                  onChange={(e) => setEditNotes(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 p-3 text-sm"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditing(null)}
                  className="min-h-11 rounded-xl border border-slate-300 px-4 text-sm font-medium text-slate-700"
                >
                  انصراف
                </button>
                <button
                  type="submit"
                  className="min-h-11 rounded-xl bg-emerald-800 px-5 text-sm font-bold text-white hover:bg-emerald-900"
                >
                  ذخیره تغییرات
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </div>
  );
}
