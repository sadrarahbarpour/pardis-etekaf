import Link from 'next/link';
import { ClipboardCheck } from 'lucide-react';
import { PublicHeader } from '@/components/PublicHeader';
import { formatJalaliDateTime } from '@/lib/jalali';
import { listPublicActiveSurveys } from '@/modules/surveys/service';

export const dynamic = 'force-dynamic';

export default async function PublicSurveysPage() {
  const surveys = await listPublicActiveSurveys();

  return (
    <div className="min-h-screen bg-slate-50">
      <PublicHeader />
      <main className="mx-auto max-w-3xl space-y-6 px-4 py-8">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">نظرسنجی‌های اعتکاف شهرستان پردیس</h1>
          <p className="mt-1 text-sm text-slate-600">
            دیدگاه‌های شما برای بهبود کیفیت برنامه‌های مساجد بررسی می‌شود و نظرسنجی‌های ناشناس بدون ثبت نام یا شماره ذخیره می‌شوند.
          </p>
        </div>

        {surveys.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
            در حال حاضر نظرسنجی فعالی منتشر نشده است.
          </div>
        ) : (
          <div className="space-y-4">
            {surveys.map((s) => (
              <article
                key={s.id}
                className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-base font-bold text-slate-900">{s.title}</h2>
                    <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-900">
                      {s.scope === 'COUNTY_WIDE' ? 'سراسری شهرستان' : s.mosqueName || 'اختصاصی مسجد'}
                    </span>
                    {s.isAnonymous ? (
                      <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs text-slate-700">
                        ناشناس
                      </span>
                    ) : null}
                  </div>
                  {s.description ? <p className="text-xs text-slate-600">{s.description}</p> : null}
                  <p className="text-xs text-slate-500">
                    مهلت پاسخ‌گویی تا: {formatJalaliDateTime(s.endsAt)}
                  </p>
                </div>

                <Link
                  href={`/survey/${s.publicSlug}`}
                  className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-emerald-800 px-4 text-sm font-bold text-white hover:bg-emerald-900"
                >
                  <ClipboardCheck className="h-4 w-4" aria-hidden="true" />
                  <span>شرکت در نظرسنجی</span>
                </Link>
              </article>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
