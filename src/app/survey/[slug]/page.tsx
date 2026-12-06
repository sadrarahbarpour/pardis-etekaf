'use client';

import { use, useEffect, useState } from 'react';
import Link from 'next/link';
import { AlertCircle, CheckCircle2, Loader2, Star } from 'lucide-react';
import { PublicHeader } from '@/components/PublicHeader';
import { toPersianDigits } from '@/lib/jalali';

interface Question {
  id: string;
  questionText: string;
  questionType: 'SINGLE_CHOICE' | 'MULTI_CHOICE' | 'RATING' | 'TEXT';
  options: string[];
  isRequired: boolean;
}

interface SurveyMeta {
  id: string;
  title: string;
  description: string | null;
  mosqueName: string | null;
  scope: string;
  targetDay: string | null;
  isAnonymous: boolean;
}

export default function PublicSurveyRespondPage(props: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = use(props.params);
  const [survey, setSurvey] = useState<SurveyMeta | null>(null);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [loading, setLoading] = useState(true);

  const [nationalCode, setNationalCode] = useState('');
  const [mobile, setMobile] = useState('');
  const [answers, setAnswers] = useState<
    Record<string, { selectedOptions?: string[]; ratingValue?: number; textValue?: string }>
  >({});

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [doneMsg, setDoneMsg] = useState('');

  useEffect(() => {
    fetch(`/api/public/surveys/${encodeURIComponent(slug)}`)
      .then((r) => r.json())
      .then((j) => {
        if (j.ok) {
          setSurvey(j.data.survey);
          setQuestions(j.data.questions);
        } else {
          setErrorMsg(j.error || 'نظرسنجی یافت نشد.');
        }
      })
      .finally(() => setLoading(false));
  }, [slug]);

  function setChoice(qId: string, opt: string, multi: boolean) {
    setAnswers((prev) => {
      const current = prev[qId]?.selectedOptions || [];
      const next = multi
        ? current.includes(opt)
          ? current.filter((x) => x !== opt)
          : [...current, opt]
        : [opt];
      return { ...prev, [qId]: { ...prev[qId], selectedOptions: next } };
    });
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg('');
    setSubmitting(true);
    try {
      const payload = {
        nationalCode,
        mobile,
        answers: questions.map((q) => ({
          questionId: q.id,
          selectedOptions: answers[q.id]?.selectedOptions || [],
          ratingValue: answers[q.id]?.ratingValue ?? null,
          textValue: answers[q.id]?.textValue ?? null,
        })),
      };
      const res = await fetch(`/api/public/surveys/${encodeURIComponent(slug)}/respond`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!json.ok) {
        setErrorMsg(json.error || 'خطا در ثبت نظرسنجی.');
        return;
      }
      setDoneMsg(json.data.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <PublicHeader />
      <main className="mx-auto max-w-2xl px-4 py-8">
        {loading ? (
          <div className="flex items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-white p-10 text-sm text-slate-500">
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            <span>در حال دریافت پرسش‌های نظرسنجی...</span>
          </div>
        ) : doneMsg ? (
          <div className="space-y-4 rounded-2xl border border-emerald-200 bg-white p-8 text-center">
            <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-700" aria-hidden="true" />
            <h1 className="text-xl font-extrabold text-slate-900">پاسخ شما ثبت شد</h1>
            <p className="text-sm text-slate-600">{doneMsg}</p>
            <Link
              href="/surveys"
              className="inline-flex min-h-11 items-center rounded-xl bg-emerald-800 px-5 text-sm font-bold text-white"
            >
              بازگشت به فهرست نظرسنجی‌ها
            </Link>
          </div>
        ) : !survey ? (
          <div className="rounded-2xl border border-red-200 bg-red-50 p-6 text-sm text-red-900">
            {errorMsg || 'نظرسنجی یافت نشد.'}
          </div>
        ) : (
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8">
            <h1 className="text-xl font-extrabold text-slate-900">{survey.title}</h1>
            {survey.description ? (
              <p className="mt-1 text-sm text-slate-600">{survey.description}</p>
            ) : null}
            <p className="mt-2 text-xs text-emerald-800">
              {survey.isAnonymous
                ? 'این نظرسنجی کاملاً ناشناس است؛ کد ملی فقط برای احراز شرکت معتکف و جلوگیری از ثبت تکراری بررسی می‌شود.'
                : 'پاسخ شما برای پیگیری بهتر در پنل مدیر مجاز ثبت می‌شود.'}
            </p>

            {errorMsg ? (
              <div
                role="alert"
                className="mt-4 flex items-center gap-2 rounded-xl border border-red-300 bg-red-50 p-3 text-sm text-red-900"
              >
                <AlertCircle className="h-4 w-4 shrink-0 text-red-700" aria-hidden="true" />
                <span>{errorMsg}</span>
              </div>
            ) : null}

            <form onSubmit={handleSubmit} className="mt-6 space-y-6">
              <div className="grid gap-4 rounded-xl border border-slate-200 bg-slate-50 p-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="svNid" className="mb-1 block text-xs font-medium">
                    کد ملی معتکف <span className="text-red-600">*</span>
                  </label>
                  <input
                    id="svNid"
                    required
                    inputMode="numeric"
                    maxLength={10}
                    dir="ltr"
                    value={nationalCode}
                    onChange={(e) => setNationalCode(e.target.value)}
                    className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-left text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="svMob" className="mb-1 block text-xs font-medium">
                    شماره همراه ثبت‌شده <span className="text-red-600">*</span>
                  </label>
                  <input
                    id="svMob"
                    required
                    type="tel"
                    inputMode="tel"
                    maxLength={11}
                    dir="ltr"
                    value={mobile}
                    onChange={(e) => setMobile(e.target.value)}
                    className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-left text-sm"
                  />
                </div>
              </div>

              {questions.map((q, idx) => (
                <fieldset key={q.id} className="space-y-2.5 border-b border-slate-100 pb-5">
                  <legend className="text-sm font-bold text-slate-900">
                    {toPersianDigits(idx + 1)}. {q.questionText}{' '}
                    {q.isRequired ? <span className="text-red-600">*</span> : null}
                  </legend>

                  {q.questionType === 'SINGLE_CHOICE' || q.questionType === 'MULTI_CHOICE' ? (
                    <div className="space-y-2 pt-1">
                      {q.options.map((opt) => {
                        const checked = (answers[q.id]?.selectedOptions || []).includes(opt);
                        return (
                          <label
                            key={opt}
                            className="flex min-h-11 cursor-pointer items-center gap-2.5 rounded-xl border border-slate-200 px-3.5 py-2 text-sm hover:bg-slate-50 has-[:checked]:border-emerald-700 has-[:checked]:bg-emerald-50"
                          >
                            <input
                              type={q.questionType === 'MULTI_CHOICE' ? 'checkbox' : 'radio'}
                              name={`q-${q.id}`}
                              checked={checked}
                              onChange={() =>
                                setChoice(q.id, opt, q.questionType === 'MULTI_CHOICE')
                              }
                              className="h-4 w-4 accent-emerald-800"
                            />
                            <span>{opt}</span>
                          </label>
                        );
                      })}
                    </div>
                  ) : null}

                  {q.questionType === 'RATING' ? (
                    <div className="flex flex-wrap gap-2 pt-1">
                      {[1, 2, 3, 4, 5].map((star) => {
                        const active = answers[q.id]?.ratingValue === star;
                        return (
                          <button
                            key={star}
                            type="button"
                            onClick={() =>
                              setAnswers((prev) => ({
                                ...prev,
                                [q.id]: { ...prev[q.id], ratingValue: star },
                              }))
                            }
                            className={`inline-flex min-h-11 items-center gap-1 rounded-xl border px-3.5 text-sm font-bold ${
                              active
                                ? 'border-amber-500 bg-amber-500 text-slate-950'
                                : 'border-slate-300 bg-white text-slate-700'
                            }`}
                          >
                            <Star className="h-4 w-4" aria-hidden="true" />
                            <span>{toPersianDigits(star)}</span>
                          </button>
                        );
                      })}
                    </div>
                  ) : null}

                  {q.questionType === 'TEXT' ? (
                    <textarea
                      rows={3}
                      required={q.isRequired}
                      value={answers[q.id]?.textValue || ''}
                      onChange={(e) =>
                        setAnswers((prev) => ({
                          ...prev,
                          [q.id]: { ...prev[q.id], textValue: e.target.value },
                        }))
                      }
                      className="w-full rounded-xl border border-slate-300 p-3 text-sm"
                    />
                  ) : null}
                </fieldset>
              ))}

              <button
                type="submit"
                disabled={submitting}
                className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-emerald-800 px-5 text-base font-bold text-white hover:bg-emerald-900 disabled:opacity-60"
              >
                {submitting ? <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" /> : null}
                <span>ثبت نهایی پاسخ‌ها</span>
              </button>
            </form>
          </div>
        )}
      </main>
    </div>
  );
}
