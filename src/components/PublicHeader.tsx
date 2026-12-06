'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ClipboardCheck, HandHeart, User, UserPlus } from 'lucide-react';
import { toPersianDigits } from '@/lib/jalali';

export function PublicHeader({ title }: { title?: string }) {
  const [member, setMember] = useState<{
    memberId: string;
    mobile: string;
    fullName: string | null;
    firstName: string | null;
  } | null>(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let active = true;
    fetch('/api/member/me')
      .then((r) => r.json())
      .then((j) => {
        if (active && j.ok && j.data?.member) {
          setMember(j.data.member);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoaded(true);
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3">
        <Link href="/" className="flex items-center gap-2.5 text-slate-900">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-800 text-lg font-bold text-white shadow-xs">
            ا
          </span>
          <div>
            <span className="block text-sm font-extrabold sm:text-base">
              {title || 'سامانه اعتکاف شهرستان پردیس'}
            </span>
            <span className="block text-[11px] text-slate-500">
              ثبت‌نام یکپارچه مساجد شهرستان پردیس
            </span>
          </div>
        </Link>

        <nav aria-label="منوی اصلی" className="flex flex-wrap items-center gap-1.5 sm:gap-2">
          <Link
            href="/register"
            className="inline-flex min-h-10 items-center gap-1.5 rounded-lg bg-emerald-800 px-3 py-2 text-xs font-semibold text-white transition hover:bg-emerald-900 sm:text-sm"
          >
            <UserPlus className="h-4 w-4" aria-hidden="true" />
            <span>ثبت‌نام اعتکاف</span>
          </Link>

          <Link
            href="/servants/register"
            className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 transition hover:bg-slate-100 sm:text-sm"
          >
            <HandHeart className="h-4 w-4" aria-hidden="true" />
            <span>ثبت‌نام خادمین</span>
          </Link>

          <Link
            href="/surveys"
            className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 transition hover:bg-slate-100 sm:text-sm"
          >
            <ClipboardCheck className="h-4 w-4" aria-hidden="true" />
            <span>نظرسنجی</span>
          </Link>

          {loaded ? (
            member ? (
              <Link
                href="/account"
                className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-emerald-700 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-950 transition hover:bg-emerald-100 sm:text-sm"
              >
                <User className="h-4 w-4" aria-hidden="true" />
                <span>{member.firstName ? `سلام، ${member.firstName}` : 'حساب من'}</span>
              </Link>
            ) : (
              <Link
                href="/auth"
                className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-slate-800 bg-slate-900 px-3 py-2 text-xs font-semibold text-white transition hover:bg-slate-800 sm:text-sm"
              >
                <User className="h-4 w-4" aria-hidden="true" />
                <span>ورود / عضویت</span>
              </Link>
            )
          ) : null}
        </nav>
      </div>
    </header>
  );
}

export function StatusBadge({ status }: { status: string }) {
  const styles: Record<string, string> = {
    PENDING: 'border-amber-300 bg-amber-50 text-amber-900',
    APPROVED: 'border-emerald-300 bg-emerald-50 text-emerald-900',
    REJECTED: 'border-red-300 bg-red-50 text-red-900',
    CANCELLED: 'border-slate-300 bg-slate-100 text-slate-700',
  };
  const labels: Record<string, string> = {
    PENDING: 'در انتظار بررسی',
    APPROVED: 'تأیید شده',
    REJECTED: 'رد شده',
    CANCELLED: 'لغو شده',
  };

  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
        styles[status] || styles.PENDING
      }`}
    >
      {labels[status] || status}
    </span>
  );
}

export { toPersianDigits };
