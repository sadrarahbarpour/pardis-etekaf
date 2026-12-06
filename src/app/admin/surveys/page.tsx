'use client';

import { useEffect, useState } from 'react';
import { BarChart3, Copy, Plus, Trash2 } from 'lucide-react';
import { toPersianDigits } from '@/lib/jalali';

interface SurveyItem {
  id: string;
  scope: 'MOSQUE_ONLY' | 'COUNTY_WIDE';
  ownerMosqueName: string | null;
  title: string;
  targetDay: string | null;
  isAnonymous: boolean;
  isMandatory: boolean;
  status: 'DRAFT' | 'ACTIVE' | 'CLOSED';
  publicSlug: string;
  responseCount: number;
}

interface SurveyResults {
  survey: { title: string; isAnonymous: boolean; mosqueName: string | null };
  totalResponses: number;
  byMosque: Array<{ mosqueName: string; count: number }>;
  questions: Array<{
    id: string;
    questionText: string;
    questionType: string;
    answerCount: number;
    distribution?: Array<{ option: string; count: number; percent: number }>;
    averageRating?: number;
    ratingDistribution?: Array<{ star: number; count: number }>;
    textResponses?: string[];
  }>;
}

export default function AdminSurveysPage() {
  const [role, setRole] = useState<'SUPER_ADMIN' | 'MOSQUE_ADMIN'>('MOSQUE_ADMIN');
  const [mosques, setMosques] = useState<Array<{ id: string; name: string }>>([]);
  const [surveys, setSurveys] = useState<SurveyItem[]>([]);
  const [results, setResults] = useState<SurveyResults | null>(null);

  const [title, setTitle] = useState('');
  const [scope, setScope] = useState<'MOSQUE_ONLY' | 'COUNTY_WIDE'>('MOSQUE_ONLY');
  const [ownerMosqueId, setOwnerMosqueId] = useState('');
  const [targetDay, setTargetDay] = useState('کل دوره');
  const [isAnonymous, setIsAnonymous] = useState(true);
  const [isMandatory, setIsMandatory] = useState(false);
  const [startsAtJalali, setStartsAtJalali] = useState('1405/09/01');
  const [endsAtJalali, setEndsAtJalali] = useState('1406/12/29');

  const [questions, setQuestions] = useState<
    Array<{
      questionText: string;
      questionType: 'SINGLE_CHOICE' | 'MULTI_CHOICE' | 'RATING' | 'TEXT';
      optionsRaw: string;
    }>
  >([
    {
      questionText: 'کیفیت برنامه‌های فرهنگی و سخنرانی‌ها را چگونه ارزیابی می‌کنید؟',
      questionType: 'RATING',
      optionsRaw: '',
    },
    {
      questionText: 'کدام بخش نیاز به بهبود بیشتری دارد؟',
      questionType: 'SINGLE_CHOICE',
      optionsRaw: 'پذیرایی و غذا, نظم و انتظامات, برنامه‌های فرهنگی, امکانات مسجد',
    },
    {
      questionText: 'پیشنهاد یا انتقاد خود را بنویسید:',
      questionType: 'TEXT',
      optionsRaw: '',
    },
  ]);

  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  async function load() {
    const [meRes, mRes, sRes] = await Promise.all([
      fetch('/api/auth/me'),
      fetch('/api/admin/mosques'),
      fetch('/api/admin/surveys'),
    ]);
    const [meJson, mJson, sJson] = await Promise.all([meRes.json(), mRes.json(), sRes.json()]);
    if (meJson.ok) setRole(meJson.data.user.role);
    if (mJson.ok) {
      setMosques(mJson.data.mosques);
      if (!ownerMosqueId && mJson.data.mosques[0]) setOwnerMosqueId(mJson.data.mosques[0].id);
    }
    if (sJson.ok) setSurveys(sJson.data.surveys);
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setMsg('');
    setErr('');
    const res = await fetch('/api/admin/surveys', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title,
        scope: role === 'SUPER_ADMIN' ? scope : 'MOSQUE_ONLY',
        ownerMosqueId: scope === 'MOSQUE_ONLY' ? ownerMosqueId : null,
        targetDay,
        isAnonymous,
        isMandatory,
        startsAtJalali,
        endsAtJalali,
        questions: questions.map((q) => ({
          questionText: q.questionText,
          questionType: q.questionType,
          options: q.optionsRaw
            .split(/[،,]/)
            .map((s) => s.trim())
            .filter(Boolean),
          isRequired: q.questionType !== 'TEXT',
        })),
      }),
    });
    const json = await res.json();
    if (!json.ok) {
      setErr(json.error || 'ایجاد نظرسنجی انجام نشد.');
      return;
    }
    setTitle('');
    setMsg('نظرسنجی جدید با موفقیت ایجاد شد.');
    await load();
  }

  async function viewResults(id: string) {
    const res = await fetch(`/api/admin/surveys/${id}/results`);
    const json = await res.json();
    if (json.ok) setResults(json.data);
  }

  async function toggleStatus(s: SurveyItem) {
    const next = s.status === 'ACTIVE' ? 'CLOSED' : 'ACTIVE';
    await fetch(`/api/admin/surveys/${s.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: next }),
    });
    await load();
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900">مدیریت نظرسنجی‌ها و نتایج محرمانه</h1>
        <p className="mt-1 text-sm text-slate-600">
          تعریف نظرسنجی اختصاصی مسجد یا سراسری شهرستان؛ نتایج فقط در پنل مدیران مجاز نمایش داده می‌شوند.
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

      <section className="rounded-2xl border border-slate-200 bg-white p-5">
        <h2 className="mb-4 text-base font-bold">ایجاد نظرسنجی جدید</h2>
        <form onSubmit={handleCreate} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <input
              required
              placeholder="عنوان نظرسنجی (مثلاً نظرسنجی روز اول)"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="min-h-11 rounded-xl border border-slate-300 px-3 text-sm sm:col-span-2"
            />
            {role === 'SUPER_ADMIN' ? (
              <select
                value={scope}
                onChange={(e) => setScope(e.target.value as 'MOSQUE_ONLY' | 'COUNTY_WIDE')}
                className="min-h-11 rounded-xl border border-slate-300 bg-white px-3 text-sm"
              >
                <option value="MOSQUE_ONLY">اختصاصی یک مسجد</option>
                <option value="COUNTY_WIDE">سراسری شهرستان</option>
              </select>
            ) : null}
            {scope === 'MOSQUE_ONLY' ? (
              <select
                value={ownerMosqueId}
                onChange={(e) => setOwnerMosqueId(e.target.value)}
                className="min-h-11 rounded-xl border border-slate-300 bg-white px-3 text-sm"
              >
                {mosques.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
              </select>
            ) : null}
            <input
              placeholder="روز هدف (مثلاً روز دوم)"
              value={targetDay}
              onChange={(e) => setTargetDay(e.target.value)}
              className="min-h-11 rounded-xl border border-slate-300 px-3 text-sm"
            />
            <input
              dir="ltr"
              placeholder="شروع (شمسی)"
              value={startsAtJalali}
              onChange={(e) => setStartsAtJalali(e.target.value)}
              className="min-h-11 rounded-xl border border-slate-300 px-3 text-left text-sm"
            />
            <input
              dir="ltr"
              placeholder="پایان (شمسی)"
              value={endsAtJalali}
              onChange={(e) => setEndsAtJalali(e.target.value)}
              className="min-h-11 rounded-xl border border-slate-300 px-3 text-left text-sm"
            />
          </div>

          <div className="flex flex-wrap gap-5 text-sm">
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={isAnonymous}
                onChange={(e) => setIsAnonymous(e.target.checked)}
                className="h-4 w-4 accent-emerald-800"
              />
              <span>نظرسنجی ناشناس باشد</span>
            </label>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={isMandatory}
                onChange={(e) => setIsMandatory(e.target.checked)}
                className="h-4 w-4 accent-emerald-800"
              />
              <span>پاسخ‌گویی اجباری باشد</span>
            </label>
          </div>

          <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-700">پرسش‌های نظرسنجی</span>
              <button
                type="button"
                onClick={() =>
                  setQuestions((prev) => [
                    ...prev,
                    { questionText: '', questionType: 'RATING', optionsRaw: '' },
                  ])
                }
                className="inline-flex min-h-9 items-center gap-1 rounded-lg bg-white px-2.5 text-xs font-semibold text-emerald-800 border border-emerald-300"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>افزودن پرسش</span>
              </button>
            </div>
            {questions.map((q, idx) => (
              <div key={idx} className="grid gap-2 rounded-xl bg-white p-3 sm:grid-cols-[1.5fr_0.8fr_1.2fr_auto]">
                <input
                  required
                  placeholder="متن پرسش"
                  value={q.questionText}
                  onChange={(e) => {
                    const next = [...questions];
                    next[idx].questionText = e.target.value;
                    setQuestions(next);
                  }}
                  className="min-h-10 rounded-lg border border-slate-300 px-2.5 text-xs"
                />
                <select
                  value={q.questionType}
                  onChange={(e) => {
                    const next = [...questions];
                    next[idx].questionType = e.target.value as typeof q.questionType;
                    setQuestions(next);
                  }}
                  className="min-h-10 rounded-lg border border-slate-300 bg-white px-2 text-xs"
                >
                  <option value="RATING">امتیازی (۱ تا ۵)</option>
                  <option value="SINGLE_CHOICE">تک‌گزینه‌ای</option>
                  <option value="MULTI_CHOICE">چندگزینه‌ای</option>
                  <option value="TEXT">تشریحی</option>
                </select>
                <input
                  disabled={q.questionType === 'RATING' || q.questionType === 'TEXT'}
                  placeholder="گزینه‌ها (با ویرگول جدا کنید)"
                  value={q.optionsRaw}
                  onChange={(e) => {
                    const next = [...questions];
                    next[idx].optionsRaw = e.target.value;
                    setQuestions(next);
                  }}
                  className="min-h-10 rounded-lg border border-slate-300 px-2.5 text-xs disabled:bg-slate-100"
                />
                <button
                  type="button"
                  onClick={() => setQuestions((prev) => prev.filter((_, i) => i !== idx))}
                  className="inline-flex min-h-10 items-center justify-center rounded-lg px-2 text-red-700 hover:bg-red-50"
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            ))}
          </div>

          <button
            type="submit"
            className="min-h-11 rounded-xl bg-emerald-800 px-5 text-sm font-bold text-white hover:bg-emerald-900"
          >
            ایجاد و انتشار نظرسنجی
          </button>
        </form>
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5">
          <h2 className="text-base font-bold">فهرست نظرسنجی‌ها</h2>
          {surveys.map((s) => (
            <div key={s.id} className="rounded-xl border border-slate-200 p-4 text-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-bold">{s.title}</p>
                <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold">
                  {toPersianDigits(s.responseCount)} پاسخ
                </span>
              </div>
              <p className="mt-1 text-xs text-slate-500">
                {s.scope === 'COUNTY_WIDE' ? 'سراسری شهرستان' : s.ownerMosqueName} •{' '}
                {s.isAnonymous ? 'ناشناس' : 'با مشخصات'}
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => viewResults(s.id)}
                  className="inline-flex min-h-9 items-center gap-1 rounded-lg bg-emerald-800 px-3 text-xs font-semibold text-white"
                >
                  <BarChart3 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>مشاهده نتایج</span>
                </button>
                <button
                  type="button"
                  onClick={() => toggleStatus(s)}
                  className="min-h-9 rounded-lg border border-slate-300 px-3 text-xs font-medium"
                >
                  {s.status === 'ACTIVE' ? 'بستن نظرسنجی' : 'فعال‌سازی'}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    navigator.clipboard?.writeText(`${window.location.origin}/survey/${s.publicSlug}`)
                  }
                  className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-slate-300 px-2.5 text-xs"
                >
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>کپی لینک</span>
                </button>
              </div>
            </div>
          ))}
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-5">
          <h2 className="mb-3 text-base font-bold">گزارش آماری و نمودار نتایج</h2>
          {!results ? (
            <p className="text-xs text-slate-500">
              روی «مشاهده نتایج» یکی از نظرسنجی‌ها کلیک کنید.
            </p>
          ) : (
            <div className="space-y-5">
              <div className="rounded-xl bg-emerald-50 p-3 text-sm">
                <p className="font-bold text-emerald-950">{results.survey.title}</p>
                <p className="text-xs text-emerald-800">
                  تعداد کل پاسخ‌های ثبت‌شده: {toPersianDigits(results.totalResponses)}
                </p>
              </div>

              {results.questions.map((q) => (
                <div key={q.id} className="space-y-2 border-b border-slate-100 pb-4 text-xs">
                  <p className="text-sm font-bold text-slate-900">{q.questionText}</p>
                  {q.questionType === 'RATING' ? (
                    <p className="font-semibold text-amber-700">
                      میانگین امتیاز: {toPersianDigits(q.averageRating ?? 0)} از ۵
                    </p>
                  ) : null}
                  {q.distribution?.map((d) => (
                    <div key={d.option} className="space-y-1">
                      <div className="flex justify-between">
                        <span>{d.option}</span>
                        <span>
                          {toPersianDigits(d.count)} ({toPersianDigits(d.percent)}٪)
                        </span>
                      </div>
                      <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                        <div
                          className="h-full rounded-full bg-emerald-700"
                          style={{ width: `${d.percent}%` }}
                        />
                      </div>
                    </div>
                  ))}
                  {q.textResponses?.length ? (
                    <ul className="list-disc space-y-1 pr-4 text-slate-700">
                      {q.textResponses.map((t, i) => (
                        <li key={i}>{t}</li>
                      ))}
                    </ul>
                  ) : null}
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
