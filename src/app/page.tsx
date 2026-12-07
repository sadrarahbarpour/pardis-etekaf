import Link from 'next/link';
import { and, count, eq } from 'drizzle-orm';
import {
  Building2,
  CalendarDays,
  CheckCircle2,
  ClipboardCheck,
  HandHeart,
  QrCode,
  ShieldCheck,
  UserPlus,
} from 'lucide-react';
import { PublicHeader } from '@/components/PublicHeader';
import { getDb, schema } from '@/db';
import { getRegistrationWindowStatus } from '@/modules/registrations/service';
import { formatJalaliDate, toPersianDigits } from '@/lib/jalali';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const statusInfo = await getRegistrationWindowStatus();
  const cycle = statusInfo.cycle;
  let openMosquesCount = 0;
  if (cycle) {
    const db = getDb();
    const [row] = await db
      .select({ cnt: count() })
      .from(schema.cycleMosques)
      .where(and(eq(schema.cycleMosques.cycleId, cycle.id), eq(schema.cycleMosques.isActive, true)));
    openMosquesCount = Number(row?.cnt ?? 0);
  }

  return (
    <div className="islamic-bg min-h-screen">
      <PublicHeader />

      <main className="mx-auto max-w-6xl space-y-10 px-4 py-8 sm:py-10">
        {/* سرصفحه ایرانی-اسلامی */}
        <section className="relative overflow-hidden rounded-3xl border-2 border-amber-400/60 bg-gradient-to-bl from-[#0b4f4a] via-[#0d5c57] to-[#15315b] p-6 text-white shadow-xl sm:p-10">
          <div className="islamic-hero-pattern pointer-events-none absolute inset-0 opacity-60" />

          {/* محراب و گنبد تزئینی در گوشه */}
          <svg
            viewBox="0 0 220 180"
            aria-hidden="true"
            className="pointer-events-none absolute -left-4 bottom-0 hidden h-56 w-64 text-amber-200/15 md:block"
            fill="currentColor"
          >
            <path d="M10 180 V130 H40 V70 L48 45 L56 70 V130 H82 C85 88 105 58 140 42 C175 58 195 88 198 130 H220 V180 Z" />
          </svg>

          <div className="relative z-10 max-w-3xl space-y-4">
            <p className="text-xs font-medium text-amber-200/95">
              بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ • شهر ایمان و معنویت
            </p>

            <span className="inline-flex items-center gap-2 rounded-full border border-amber-300/40 bg-white/10 px-3.5 py-1 text-xs font-medium text-amber-100">
              <CalendarDays className="h-4 w-4 text-amber-300" aria-hidden="true" />
              <span>{cycle ? cycle.title : 'دوره جدید اعتکاف شهرستان پردیس'}</span>
            </span>

            <h1 className="text-2xl font-black leading-snug sm:text-4xl">
              سامانه جامع اعتکاف شهرستان پردیس
            </h1>

            <p className="text-sm leading-7 text-emerald-50/95 sm:text-base">
              پنجره یکپارچه ثبت‌نام معتکفین، خادمین افتخاری و مدیریت مساجد شهرستان پردیس؛ ورود با
              شماره همراه، پرداخت کارت‌به‌کارت یا درب مسجد و دریافت کارت دیجیتال مزین به رمز اعتبارسنجی.
            </p>
          </div>

          {cycle ? (
            <div className="relative z-10 mt-7 grid gap-3 border-t border-amber-300/25 pt-6 text-xs sm:grid-cols-4 sm:text-sm">
              <div className="rounded-2xl border border-white/15 bg-white/10 p-3.5">
                <span className="block text-amber-200">وضعیت نام‌نویسی</span>
                <strong className="mt-1 block text-base">
                  {statusInfo.status === 'OPEN' ? 'در حال نام‌نویسی' : 'بسته است'}
                </strong>
              </div>
              <div className="rounded-2xl border border-white/15 bg-white/10 p-3.5">
                <span className="block text-amber-200">بازه ثبت‌نام</span>
                <strong className="mt-1 block">
                  {formatJalaliDate(cycle.registrationStartsAt)} تا{' '}
                  {formatJalaliDate(cycle.registrationEndsAt)}
                </strong>
              </div>
              <div className="rounded-2xl border border-white/15 bg-white/10 p-3.5">
                <span className="block text-amber-200">زمان مراسم اعتکاف</span>
                <strong className="mt-1 block">
                  {formatJalaliDate(cycle.startDate)} تا {formatJalaliDate(cycle.endDate)}
                </strong>
              </div>
              <div className="rounded-2xl border border-white/15 bg-white/10 p-3.5">
                <span className="block text-amber-200">مساجد میزبان فعال</span>
                <strong className="mt-1 block text-base">
                  {toPersianDigits(openMosquesCount)} برنامه فعال
                </strong>
              </div>
            </div>
          ) : null}
        </section>

        {/* سه بخش اصلی سامانه در صفحه نخست */}
        <section aria-label="درگاه‌های اصلی سامانه" className="grid gap-5 md:grid-cols-3">
          {/* ۱. معتکفین */}
          <article className="gold-border-frame flex flex-col justify-between rounded-3xl bg-white p-6">
            <div>
              <div className="flex items-center justify-between">
                <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-[#0d5c57] text-amber-100 shadow-xs">
                  <UserPlus className="h-6 w-6" aria-hidden="true" />
                </span>
                <span className="rounded-full border border-emerald-200 bg-emerald-50 px-3 py-0.5 text-xs font-bold text-emerald-900">
                  درگاه معتکفین
                </span>
              </div>
              <h2 className="mt-4 text-lg font-extrabold text-slate-900">
                ثبت‌نام و حساب کاربری معتکفین
              </h2>
              <p className="mt-2 text-sm leading-6 text-slate-600">
                با شماره همراه و کد تأیید پیامکی وارد شوید، مسجد متناسب با سن و جنسیت را انتخاب
                کنید و هزینه را کارت‌به‌کارت (با ارسال رسید) یا درب مسجد بپردازید.
              </p>
            </div>
            <div className="mt-5 flex flex-wrap gap-2">
              <Link
                href="/register"
                className="inline-flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#0d5c57] px-4 text-sm font-bold text-white hover:bg-[#094743]"
              >
                <span>شروع ثبت‌نام اعتکاف</span>
              </Link>
              <Link
                href="/account"
                className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl border border-emerald-700/30 bg-emerald-50 px-3.5 text-xs font-bold text-emerald-900 hover:bg-emerald-100"
              >
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                <span>حساب من</span>
              </Link>
            </div>
          </article>

          {/* ۲. خادمین */}
          <article className="gold-border-frame flex flex-col justify-between rounded-3xl bg-white p-6">
            <div>
              <div className="flex items-center justify-between">
                <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-[#15315b] text-amber-100 shadow-xs">
                  <HandHeart className="h-6 w-6" aria-hidden="true" />
                </span>
                <span className="rounded-full border border-blue-200 bg-blue-50 px-3 py-0.5 text-xs font-bold text-blue-900">
                  درگاه خادمین
                </span>
              </div>
              <h2 className="mt-4 text-lg font-extrabold text-slate-900">
                ثبت‌نام خادمین افتخاری مساجد
              </h2>
              <p className="mt-2 text-sm leading-6 text-slate-600">
                همکاری در بخش‌های اجرایی، فرهنگی، انتظامات و تدارکات مساجد؛ پس از ورود پیامکی با
                شماره همراه، درخواست خادمی را ثبت کرده و کارت خادم دریافت کنید.
              </p>
            </div>
            <div className="mt-5">
              <Link
                href="/servants/register"
                className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#15315b] px-4 text-sm font-bold text-white hover:bg-[#0e2342]"
              >
                <HandHeart className="h-4 w-4" aria-hidden="true" />
                <span>ورود و ثبت‌نام خادم</span>
              </Link>
            </div>
          </article>

          {/* ۳. مدیران مساجد */}
          <article className="gold-border-frame flex flex-col justify-between rounded-3xl bg-white p-6">
            <div>
              <div className="flex items-center justify-between">
                <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-600 text-white shadow-xs">
                  <ShieldCheck className="h-6 w-6" aria-hidden="true" />
                </span>
                <span className="rounded-full border border-amber-300 bg-amber-50 px-3 py-0.5 text-xs font-bold text-amber-950">
                  پنل مدیریت
                </span>
              </div>
              <h2 className="mt-4 text-lg font-extrabold text-slate-900">
                ورود مدیران مساجد و ستاد
              </h2>
              <p className="mt-2 text-sm leading-6 text-slate-600">
                بررسی و تأیید رسیدهای واریزی، صدور کارت دیجیتال معتکفین و خادمین، مدیریت ظرفیت
                مساجد، صدور گواهی مدرسه و دریافت گزارش‌های دقیق هر دوره.
              </p>
            </div>
            <div className="mt-5">
              <Link
                href="/login"
                className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border-2 border-amber-600 bg-amber-50 px-4 text-sm font-extrabold text-amber-950 hover:bg-amber-100"
              >
                <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                <span>ورود به پنل مدیران</span>
              </Link>
            </div>
          </article>
        </section>

        {/* مراحل انجام کار */}
        <section className="gold-border-frame rounded-3xl bg-white/95 p-6 sm:p-8">
          <h2 className="text-lg font-extrabold text-slate-900 sm:text-xl">
            مراحل ثبت‌نام معتکفین چگونه است؟
          </h2>
          <div className="mt-5 grid gap-4 md:grid-cols-4">
            {[
              {
                n: 1,
                title: 'احراز با شماره همراه',
                desc: 'شماره همراهتان را وارد کرده و کد پیامکی را تأیید کنید. مشخصات فردی فقط در ورود اول ثبت می‌شود.',
              },
              {
                n: 2,
                title: 'انتخاب مسجد مجاز',
                desc: 'فهرست مساجد عمومی، دانش‌آموزی و خانوادگی متناسب با سن و جنسیت شما به‌طور خودکار نمایش داده می‌شود.',
              },
              {
                n: 3,
                title: 'پرداخت یا انتخاب پرداخت حضوری',
                desc: 'یا هزینه را کارت‌به‌کارت کرده و تصویر رسید بفرستید، یا گزینه پرداخت درب مسجد هنگام ورود را بزنید.',
              },
              {
                n: 4,
                title: 'تأیید و دریافت کارت اسلامی',
                desc: 'پس از بررسی مدیر مسجد، کارت دیجیتال مزین به مشخصات و وضعیت پرداخت برایتان صادر و پیامک می‌شود.',
              },
            ].map((item) => (
              <div
                key={item.n}
                className="rounded-2xl border border-amber-500/25 bg-[#faf7f0] p-4"
              >
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-[#0d5c57] text-sm font-bold text-amber-100">
                  {toPersianDigits(item.n)}
                </span>
                <h3 className="mt-3 text-sm font-bold text-slate-900">{item.title}</h3>
                <p className="mt-1.5 text-xs leading-6 text-slate-600">{item.desc}</p>
              </div>
            ))}
          </div>
        </section>

        {/* امکانات جانبی */}
        <section className="grid gap-5 md:grid-cols-2">
          <div className="gold-border-frame rounded-2xl bg-white p-6">
            <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-amber-100 text-amber-900">
              <ClipboardCheck className="h-5 w-5" aria-hidden="true" />
            </span>
            <h3 className="mt-3 text-base font-bold text-slate-900">نظرسنجی‌های دوره</h3>
            <p className="mt-1.5 text-sm leading-6 text-slate-600">
              با شرکت در نظرسنجی‌های فعال هر دوره، پیشنهادهای خودتان را برای بهتر شدن برنامه‌های
              مساجد ثبت کنید.
            </p>
            <Link
              href="/surveys"
              className="mt-3 inline-flex text-sm font-bold text-amber-800 hover:underline"
            >
              مشاهده نظرسنجی‌ها ←
            </Link>
          </div>

          <div className="gold-border-frame rounded-2xl bg-white p-6">
            <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-100 text-emerald-900">
              <QrCode className="h-5 w-5" aria-hidden="true" />
            </span>
            <h3 className="mt-3 text-base font-bold text-slate-900">رمزینه (QR) پوستر مساجد</h3>
            <p className="mt-1.5 text-sm leading-6 text-slate-600">
              تمامی مساجد شهرستان پردیس از یک نشانی یکتا استفاده می‌کنند تا شهروندان با اسکن یک
              بارکد وارد همین سامانه شوند.
            </p>
            <a
              href="/api/public/qr"
              target="_blank"
              rel="noreferrer"
              className="mt-3 inline-flex text-sm font-bold text-[#0d5c57] hover:underline"
            >
              دریافت تصویر QR عمومی ←
            </a>
          </div>
        </section>

        <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-amber-500/25 pt-6 text-xs text-slate-600">
          <div className="flex items-center gap-2">
            <Building2 className="h-4 w-4 text-[#0d5c57]" aria-hidden="true" />
            <span>ستاد مردمی و هماهنگی اعتکاف شهرستان پردیس</span>
          </div>
          <Link
            href="/login"
            className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/30 bg-white px-3 py-1.5 font-semibold text-slate-700 hover:bg-amber-50"
          >
            <ShieldCheck className="h-3.5 w-3.5 text-[#15315b]" aria-hidden="true" />
            <span>پنل مدیریت شهرستان و مساجد</span>
          </Link>
        </footer>
      </main>
    </div>
  );
}
