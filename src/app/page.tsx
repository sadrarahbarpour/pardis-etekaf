import Link from 'next/link';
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
import { and, count, eq } from 'drizzle-orm';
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
    <div className="min-h-screen bg-slate-50">
      <PublicHeader />

      <main className="mx-auto max-w-6xl space-y-10 px-4 py-8 sm:py-12">
        {/* بخش معرفی اصلی */}
        <section className="overflow-hidden rounded-3xl border border-emerald-200 bg-gradient-to-bl from-emerald-900 via-emerald-800 to-teal-900 p-6 text-white shadow-lg sm:p-10">
          <div className="max-w-3xl space-y-5">
            <span className="inline-flex items-center gap-2 rounded-full border border-white/25 bg-white/10 px-3.5 py-1 text-xs font-medium">
              <CalendarDays className="h-4 w-4" aria-hidden="true" />
              <span>{cycle ? cycle.title : 'دوره جدید اعتکاف شهرستان پردیس'}</span>
            </span>

            <h1 className="text-2xl font-black leading-snug sm:text-4xl">
              ثبت‌نام یکپارچه اعتکاف مساجد شهرستان پردیس
            </h1>

            <p className="text-sm leading-7 text-emerald-50 sm:text-base">
              فقط با شماره همراه خود وارد شوید و مشخصاتتان را یک بار ثبت کنید. سامانه مساجد مناسب
              سن و جنسیت شما را نشان می‌دهد تا مسجد دلخواهتان را انتخاب کنید و پس از تأیید، کارت
              دیجیتال اعتکاف را در همین حساب کاربری دریافت کنید.
            </p>

            <div className="flex flex-wrap gap-3 pt-1">
              <Link
                href="/register"
                className="inline-flex min-h-12 items-center gap-2 rounded-xl bg-amber-400 px-6 py-3 text-sm font-extrabold text-slate-950 shadow-sm transition hover:bg-amber-300 sm:text-base"
              >
                <UserPlus className="h-5 w-5" aria-hidden="true" />
                <span>ثبت‌نام در اعتکاف</span>
              </Link>

              <Link
                href="/account"
                className="inline-flex min-h-12 items-center gap-2 rounded-xl border border-white/30 bg-white/10 px-5 py-3 text-sm font-semibold text-white transition hover:bg-white/20 sm:text-base"
              >
                <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
                <span>حساب کاربری و وضعیت من</span>
              </Link>
            </div>
          </div>

          {cycle ? (
            <div className="mt-8 grid gap-3 border-t border-white/15 pt-6 text-xs sm:grid-cols-4 sm:text-sm">
              <div className="rounded-2xl bg-white/10 p-3.5">
                <span className="block text-emerald-200">وضعیت ثبت‌نام</span>
                <strong className="mt-1 block text-base">
                  {statusInfo.status === 'OPEN' ? 'در حال نام‌نویسی' : 'بسته است'}
                </strong>
              </div>
              <div className="rounded-2xl bg-white/10 p-3.5">
                <span className="block text-emerald-200">مهلت ثبت‌نام</span>
                <strong className="mt-1 block">
                  {formatJalaliDate(cycle.registrationStartsAt)} تا{' '}
                  {formatJalaliDate(cycle.registrationEndsAt)}
                </strong>
              </div>
              <div className="rounded-2xl bg-white/10 p-3.5">
                <span className="block text-emerald-200">زمان برگزاری مراسم</span>
                <strong className="mt-1 block">
                  {formatJalaliDate(cycle.startDate)} تا {formatJalaliDate(cycle.endDate)}
                </strong>
              </div>
              <div className="rounded-2xl bg-white/10 p-3.5">
                <span className="block text-emerald-200">مساجد میزبان این دوره</span>
                <strong className="mt-1 block text-base">
                  {toPersianDigits(openMosquesCount)} مسجد فعال
                </strong>
              </div>
            </div>
          ) : null}
        </section>

        {/* مراحل ساده ثبت‌نام */}
        <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8">
          <h2 className="text-lg font-extrabold text-slate-900 sm:text-xl">
            ثبت‌نام چطور انجام می‌شود؟
          </h2>
          <div className="mt-5 grid gap-4 md:grid-cols-3">
            <div className="rounded-2xl border border-slate-100 bg-slate-50 p-5">
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-800 text-sm font-bold text-white">
                {toPersianDigits(1)}
              </span>
              <h3 className="mt-3 text-base font-bold text-slate-900">ورود با شماره همراه</h3>
              <p className="mt-1.5 text-sm leading-6 text-slate-600">
                شماره همراهتان را وارد کنید و کد تأیید پیامکی را بنویسید. اطلاعات فردی فقط در
                ورود اول گرفته می‌شود.
              </p>
            </div>
            <div className="rounded-2xl border border-slate-100 bg-slate-50 p-5">
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-800 text-sm font-bold text-white">
                {toPersianDigits(2)}
              </span>
              <h3 className="mt-3 text-base font-bold text-slate-900">انتخاب مسجد مناسب</h3>
              <p className="mt-1.5 text-sm leading-6 text-slate-600">
                فهرست مساجد عمومی، دانش‌آموزی و مادر/پدر و فرزند متناسب با سن و جنسیت شما خودکار
                نمایش داده می‌شود.
              </p>
            </div>
            <div className="rounded-2xl border border-slate-100 bg-slate-50 p-5">
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-800 text-sm font-bold text-white">
                {toPersianDigits(3)}
              </span>
              <h3 className="mt-3 text-base font-bold text-slate-900">دریافت کارت دیجیتال</h3>
              <p className="mt-1.5 text-sm leading-6 text-slate-600">
                نتیجه بررسی مدیر مسجد و لینک کارت ورود به اعتکاف به تلفنتان پیامک شده و در حساب
                کاربری هم همیشه در دسترس است.
              </p>
            </div>
          </div>
        </section>

        {/* بخش‌های دیگر سامانه */}
        <section className="grid gap-5 md:grid-cols-3">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
            <span className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-blue-100 text-blue-900">
              <HandHeart className="h-5 w-5" aria-hidden="true" />
            </span>
            <h3 className="mt-4 text-base font-bold text-slate-900">همکاری به عنوان خادم</h3>
            <p className="mt-2 text-sm leading-6 text-slate-600">
              اگر می‌خواهید در بخش اجرایی، فرهنگی، پذیرش یا تدارکات مساجد یاری برسانید، از این
              بخش درخواست خادمی ثبت کنید.
            </p>
            <Link
              href="/servants/register"
              className="mt-4 inline-flex text-sm font-bold text-blue-800 hover:underline"
            >
              ثبت‌نام خادمین ←
            </Link>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
            <span className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-amber-100 text-amber-900">
              <ClipboardCheck className="h-5 w-5" aria-hidden="true" />
            </span>
            <h3 className="mt-4 text-base font-bold text-slate-900">نظرسنجی و پیشنهادها</h3>
            <p className="mt-2 text-sm leading-6 text-slate-600">
              با شرکت در نظرسنجی‌های فعال هر دوره، دیدگاه خودتان را برای بهتر شدن برنامه‌های مساجد
              با ما در میان بگذارید.
            </p>
            <Link
              href="/surveys"
              className="mt-4 inline-flex text-sm font-bold text-amber-800 hover:underline"
            >
              مشاهده نظرسنجی‌ها ←
            </Link>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
            <span className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-100 text-emerald-900">
              <QrCode className="h-5 w-5" aria-hidden="true" />
            </span>
            <h3 className="mt-4 text-base font-bold text-slate-900">دسترسی سریع روی بنر مساجد</h3>
            <p className="mt-2 text-sm leading-6 text-slate-600">
              تمامی مساجد شهرستان پردیس از یک نشانی مشترک مدیریت می‌شوند تا با اسکن رمزینه، مستقیم
              وارد همین سامانه شوید.
            </p>
            <a
              href="/api/public/qr"
              target="_blank"
              rel="noreferrer"
              className="mt-4 inline-flex text-sm font-bold text-emerald-800 hover:underline"
            >
              دریافت تصویر QR عمومی ←
            </a>
          </div>
        </section>

        {/* فوتر ساده */}
        <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-6 text-xs text-slate-500">
          <div className="flex items-center gap-2">
            <Building2 className="h-4 w-4 text-slate-400" aria-hidden="true" />
            <span>ستاد مردمی و هماهنگی اعتکاف شهرستان پردیس</span>
          </div>
          <Link
            href="/login"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900"
          >
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
            <span>ورود مدیران مساجد و ستاد</span>
          </Link>
        </footer>
      </main>
    </div>
  );
}
