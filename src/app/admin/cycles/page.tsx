'use client';

import { useEffect, useState } from 'react';
import { CalendarPlus, CheckCircle2, Copy, Edit3, Loader2, Trash2 } from 'lucide-react';
import {
  formatJalaliDate,
  formatJalaliDateTime,
  getJalaliPartsFromDate,
  toPersianDigits,
} from '@/lib/jalali';

interface Cycle {
  id: string;
  title: string;
  jalaliYear: number;
  startDate: string;
  endDate: string;
  registrationStartsAt: string;
  registrationEndsAt: string;
  isActive: boolean;
  isArchived: boolean;
  description: string | null;
}

export default function AdminCyclesPage() {
  const [cycles, setCycles] = useState<Cycle[]>([]);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const [title, setTitle] = useState('اعتکاف سال ۱۴۰۷');
  const [jalaliYear, setJalaliYear] = useState('1407');
  const [startDateJalali, setStartDateJalali] = useState('1407/10/15');
  const [endDateJalali, setEndDateJalali] = useState('1407/10/17');
  const [regStartJalali, setRegStartJalali] = useState('1407/09/25');
  const [regStartTime, setRegStartTime] = useState('08:00');
  const [regEndJalali, setRegEndJalali] = useState('1407/10/10');
  const [regEndTime, setRegEndTime] = useState('23:59');
  const [isActive, setIsActive] = useState(false);

  const [copySourceId, setCopySourceId] = useState('');

  // ویرایش دوره
  const [editingCycle, setEditingCycle] = useState<Cycle | null>(null);
  const [eTitle, setETitle] = useState('');
  const [eYear, setEYear] = useState('');
  const [eStart, setEStart] = useState('');
  const [eEnd, setEEnd] = useState('');
  const [eRegStart, setERegStart] = useState('');
  const [eRegStartTime, setERegStartTime] = useState('');
  const [eRegEnd, setERegEnd] = useState('');
  const [eRegEndTime, setERegEndTime] = useState('');
  const [eActive, setEActive] = useState(false);

  async function load() {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/cycles');
      const json = await res.json();
      if (json.ok) {
        setCycles(json.data.cycles);
        if (json.data.cycles[0]) setCopySourceId(json.data.cycles[0].id);
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setMsg('');
    setErr('');
    const res = await fetch('/api/admin/cycles', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title,
        jalaliYear: Number(jalaliYear),
        startDateJalali,
        endDateJalali,
        registrationStartsAtJalali: regStartJalali,
        registrationStartsTime: regStartTime,
        registrationEndsAtJalali: regEndJalali,
        registrationEndsTime: regEndTime,
        isActive,
      }),
    });
    const json = await res.json();
    if (!json.ok) {
      setErr(json.error || 'خطا در ایجاد دوره.');
      return;
    }
    setMsg('دوره جدید با موفقیت ایجاد شد و داده‌های دوره‌های قبلی دست‌نخورده باقی ماندند.');
    await load();
  }

  async function toggleActive(c: Cycle) {
    setMsg('');
    setErr('');
    const res = await fetch(`/api/admin/cycles/${c.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ isActive: !c.isActive }),
    });
    const json = await res.json();
    if (!json.ok) {
      setErr(json.error || 'تغییر وضعیت انجام نشد.');
      return;
    }
    setMsg(`وضعیت دوره «${c.title}» به‌روزرسانی شد.`);
    await load();
  }

  async function handleCopyMosques(targetCycleId: string) {
    if (!copySourceId || copySourceId === targetCycleId) {
      setErr('یک دوره مبدأ متفاوت انتخاب کنید.');
      return;
    }
    setMsg('');
    setErr('');
    const res = await fetch(`/api/admin/cycles/${targetCycleId}/copy-mosques`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sourceCycleId: copySourceId }),
    });
    const json = await res.json();
    if (!json.ok) {
      setErr(json.error || 'کپی تنظیمات انجام نشد.');
      return;
    }
    setMsg(`تعداد ${toPersianDigits(json.data.copiedCount)} برنامه مسجد از دوره انتخابی کپی شد.`);
  }

  function openEditCycle(c: Cycle) {
    const startP = getJalaliPartsFromDate(c.startDate);
    const endP = getJalaliPartsFromDate(c.endDate);
    const regStartP = getJalaliPartsFromDate(c.registrationStartsAt);
    const regEndP = getJalaliPartsFromDate(c.registrationEndsAt);

    setEditingCycle(c);
    setETitle(c.title);
    setEYear(String(c.jalaliYear));
    setEStart(startP.dateStr);
    setEEnd(endP.dateStr);
    setERegStart(regStartP.dateStr);
    setERegStartTime(regStartP.timeStr);
    setERegEnd(regEndP.dateStr);
    setERegEndTime(regEndP.timeStr);
    setEActive(c.isActive);
  }

  async function handleSaveEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editingCycle) return;
    setMsg('');
    setErr('');
    const res = await fetch(`/api/admin/cycles/${editingCycle.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: eTitle,
        jalaliYear: Number(eYear),
        startDateJalali: eStart,
        endDateJalali: eEnd,
        registrationStartsAtJalali: eRegStart,
        registrationStartsTime: eRegStartTime,
        registrationEndsAtJalali: eRegEnd,
        registrationEndsTime: eRegEndTime,
        isActive: eActive,
      }),
    });
    const json = await res.json();
    if (!json.ok) {
      setErr(json.error || 'خطا در ویرایش دوره.');
      return;
    }
    setEditingCycle(null);
    setMsg('مشخصات دوره ویرایش شد.');
    await load();
  }

  async function handleDeleteCycle(c: Cycle) {
    if (!window.confirm(`آیا از حذف دوره «${c.title}» اطمینان دارید؟`)) return;
    setMsg('');
    setErr('');
    const res = await fetch(`/api/admin/cycles/${c.id}`, { method: 'DELETE' });
    const json = await res.json();
    if (!json.ok) {
      setErr(json.error || 'حذف دوره انجام نشد.');
      return;
    }
    setMsg(`دوره «${c.title}» حذف شد.`);
    await load();
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900">مدیریت دوره‌های اعتکاف</h1>
        <p className="mt-1 text-sm text-slate-600">
          تعریف دوره‌های سالانه، تعیین بازه زمانی ثبت‌نام، فعال‌سازی و کپی تنظیمات از دوره‌های قبل
        </p>
      </div>

      {msg ? (
        <div className="rounded-xl border border-emerald-300 bg-emerald-50 p-3.5 text-sm text-emerald-950">
          {msg}
        </div>
      ) : null}
      {err ? (
        <div className="rounded-xl border border-red-300 bg-red-50 p-3.5 text-sm text-red-900">
          {err}
        </div>
      ) : null}

      <section className="rounded-2xl border border-slate-200 bg-white p-5">
        <h2 className="mb-4 flex items-center gap-2 text-base font-bold text-slate-900">
          <CalendarPlus className="h-5 w-5 text-emerald-800" aria-hidden="true" />
          <span>ایجاد دوره جدید</span>
        </h2>

        <form onSubmit={handleCreate} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label htmlFor="cTitle" className="mb-1 block text-xs font-medium">
              عنوان دوره
            </label>
            <input
              id="cTitle"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="min-h-11 w-full rounded-xl border border-slate-300 px-3 text-sm"
            />
          </div>
          <div>
            <label htmlFor="cYear" className="mb-1 block text-xs font-medium">
              سال شمسی
            </label>
            <input
              id="cYear"
              type="number"
              required
              value={jalaliYear}
              onChange={(e) => setJalaliYear(e.target.value)}
              className="min-h-11 w-full rounded-xl border border-slate-300 px-3 text-sm"
            />
          </div>
          <div>
            <label htmlFor="cStart" className="mb-1 block text-xs font-medium">
              شروع اعتکاف (شمسی)
            </label>
            <input
              id="cStart"
              required
              dir="ltr"
              value={startDateJalali}
              onChange={(e) => setStartDateJalali(e.target.value)}
              className="min-h-11 w-full rounded-xl border border-slate-300 px-3 text-left text-sm"
            />
          </div>
          <div>
            <label htmlFor="cEnd" className="mb-1 block text-xs font-medium">
              پایان اعتکاف (شمسی)
            </label>
            <input
              id="cEnd"
              required
              dir="ltr"
              value={endDateJalali}
              onChange={(e) => setEndDateJalali(e.target.value)}
              className="min-h-11 w-full rounded-xl border border-slate-300 px-3 text-left text-sm"
            />
          </div>
          <div>
            <label htmlFor="rStart" className="mb-1 block text-xs font-medium">
              تاریخ شروع ثبت‌نام
            </label>
            <input
              id="rStart"
              required
              dir="ltr"
              value={regStartJalali}
              onChange={(e) => setRegStartJalali(e.target.value)}
              className="min-h-11 w-full rounded-xl border border-slate-300 px-3 text-left text-sm"
            />
          </div>
          <div>
            <label htmlFor="rStartT" className="mb-1 block text-xs font-medium">
              ساعت شروع ثبت‌نام
            </label>
            <input
              id="rStartT"
              required
              dir="ltr"
              value={regStartTime}
              onChange={(e) => setRegStartTime(e.target.value)}
              className="min-h-11 w-full rounded-xl border border-slate-300 px-3 text-left text-sm"
            />
          </div>
          <div>
            <label htmlFor="rEnd" className="mb-1 block text-xs font-medium">
              تاریخ پایان ثبت‌نام
            </label>
            <input
              id="rEnd"
              required
              dir="ltr"
              value={regEndJalali}
              onChange={(e) => setRegEndJalali(e.target.value)}
              className="min-h-11 w-full rounded-xl border border-slate-300 px-3 text-left text-sm"
            />
          </div>
          <div>
            <label htmlFor="rEndT" className="mb-1 block text-xs font-medium">
              ساعت پایان ثبت‌نام
            </label>
            <input
              id="rEndT"
              required
              dir="ltr"
              value={regEndTime}
              onChange={(e) => setRegEndTime(e.target.value)}
              className="min-h-11 w-full rounded-xl border border-slate-300 px-3 text-left text-sm"
            />
          </div>

          <div className="flex items-center gap-2 sm:col-span-2">
            <input
              id="cActive"
              type="checkbox"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
              className="h-4 w-4 accent-emerald-800"
            />
            <label htmlFor="cActive" className="text-sm">
              این دوره هم‌اکنون به‌عنوان دوره فعال ثبت‌نام تنظیم شود
            </label>
          </div>

          <div className="flex justify-end sm:col-span-2">
            <button
              type="submit"
              className="min-h-11 rounded-xl bg-emerald-800 px-5 text-sm font-bold text-white hover:bg-emerald-900"
            >
              ایجاد دوره
            </button>
          </div>
        </form>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-base font-bold text-slate-900">فهرست دوره‌ها</h2>
          {cycles.length > 1 ? (
            <div className="flex items-center gap-2 text-xs">
              <span>کپی مساجد از:</span>
              <select
                value={copySourceId}
                onChange={(e) => setCopySourceId(e.target.value)}
                className="min-h-9 rounded-lg border border-slate-300 bg-white px-2"
              >
                {cycles.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title}
                  </option>
                ))}
              </select>
            </div>
          ) : null}
        </div>

        {loading ? (
          <div className="flex items-center gap-2 py-6 text-sm text-slate-500">
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            <span>در حال بارگذاری...</span>
          </div>
        ) : (
          <div className="space-y-3">
            {cycles.map((c) => (
              <div
                key={c.id}
                className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 p-4"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <h3 className="font-bold text-slate-900">{c.title}</h3>
                    {c.isActive ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-bold text-emerald-900">
                        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                        فعال
                      </span>
                    ) : (
                      <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs text-slate-600">
                        غیرفعال
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-600">
                    اعتکاف: {formatJalaliDate(c.startDate)} تا {formatJalaliDate(c.endDate)} |
                    ثبت‌نام: {formatJalaliDateTime(c.registrationStartsAt)} تا{' '}
                    {formatJalaliDateTime(c.registrationEndsAt)}
                  </p>
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => openEditCycle(c)}
                    className="inline-flex min-h-10 items-center gap-1 rounded-xl border border-slate-300 px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>ویرایش</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleActive(c)}
                    className="min-h-10 rounded-xl border border-slate-300 px-3.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    {c.isActive ? 'غیرفعال کردن' : 'فعال کردن دوره'}
                  </button>
                  {cycles.length > 1 && c.id !== copySourceId ? (
                    <button
                      type="button"
                      onClick={() => handleCopyMosques(c.id)}
                      className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-amber-600 px-3.5 text-xs font-semibold text-white hover:bg-amber-700"
                    >
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>کپی تنظیمات مساجد به این دوره</span>
                    </button>
                  ) : null}
                  <button
                    type="button"
                    onClick={() => handleDeleteCycle(c)}
                    className="inline-flex min-h-10 items-center gap-1 rounded-xl border border-red-200 bg-red-50 px-3 text-xs font-semibold text-red-800 hover:bg-red-100"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>حذف</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {editingCycle ? (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
        >
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl">
            <h2 className="text-lg font-bold text-slate-900">ویرایش دوره اعتکاف</h2>
            <form onSubmit={handleSaveEdit} className="mt-4 grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium">عنوان دوره</label>
                <input
                  required
                  value={eTitle}
                  onChange={(e) => setETitle(e.target.value)}
                  className="min-h-10 w-full rounded-xl border border-slate-300 px-3 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">سال شمسی</label>
                <input
                  type="number"
                  required
                  value={eYear}
                  onChange={(e) => setEYear(e.target.value)}
                  className="min-h-10 w-full rounded-xl border border-slate-300 px-3 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">شروع اعتکاف</label>
                <input
                  required
                  dir="ltr"
                  value={eStart}
                  onChange={(e) => setEStart(e.target.value)}
                  className="min-h-10 w-full rounded-xl border border-slate-300 px-3 text-left text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">پایان اعتکاف</label>
                <input
                  required
                  dir="ltr"
                  value={eEnd}
                  onChange={(e) => setEEnd(e.target.value)}
                  className="min-h-10 w-full rounded-xl border border-slate-300 px-3 text-left text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">تاریخ شروع ثبت‌نام</label>
                <input
                  required
                  dir="ltr"
                  value={eRegStart}
                  onChange={(e) => setERegStart(e.target.value)}
                  className="min-h-10 w-full rounded-xl border border-slate-300 px-3 text-left text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">ساعت شروع ثبت‌نام</label>
                <input
                  required
                  dir="ltr"
                  value={eRegStartTime}
                  onChange={(e) => setERegStartTime(e.target.value)}
                  className="min-h-10 w-full rounded-xl border border-slate-300 px-3 text-left text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">تاریخ پایان ثبت‌نام</label>
                <input
                  required
                  dir="ltr"
                  value={eRegEnd}
                  onChange={(e) => setERegEnd(e.target.value)}
                  className="min-h-10 w-full rounded-xl border border-slate-300 px-3 text-left text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">ساعت پایان ثبت‌نام</label>
                <input
                  required
                  dir="ltr"
                  value={eRegEndTime}
                  onChange={(e) => setERegEndTime(e.target.value)}
                  className="min-h-10 w-full rounded-xl border border-slate-300 px-3 text-left text-sm"
                />
              </div>
              <label className="flex items-center gap-2 text-sm sm:col-span-2">
                <input
                  type="checkbox"
                  checked={eActive}
                  onChange={(e) => setEActive(e.target.checked)}
                  className="h-4 w-4 accent-emerald-800"
                />
                <span>دوره فعال ثبت‌نام باشد</span>
              </label>
              <div className="flex justify-end gap-2 pt-2 sm:col-span-2">
                <button
                  type="button"
                  onClick={() => setEditingCycle(null)}
                  className="min-h-10 rounded-xl border border-slate-300 px-4 text-xs font-semibold text-slate-700"
                >
                  انصراف
                </button>
                <button
                  type="submit"
                  className="min-h-10 rounded-xl bg-emerald-800 px-5 text-xs font-bold text-white hover:bg-emerald-900"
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
