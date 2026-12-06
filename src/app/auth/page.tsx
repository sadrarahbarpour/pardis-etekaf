'use client';

import { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { AlertCircle, ArrowLeft, CheckCircle2, KeyRound, Loader2, Phone, UserCheck } from 'lucide-react';
import { PublicHeader } from '@/components/PublicHeader';
import { toAsciiDigits, toPersianDigits } from '@/lib/jalali';

interface Phase {
  id: string;
  name: string;
}

const JALALI_MONTHS = [
  'فروردین',
  'اردیبهشت',
  'خرداد',
  'تیر',
  'مرداد',
  'شهریور',
  'مهر',
  'آبان',
  'آذر',
  'دی',
  'بهمن',
  'اسفند',
];

function safeNextUrl(raw: string | null): string {
  if (!raw || !raw.startsWith('/') || raw.startsWith('//')) return '/register';
  return raw;
}

function AuthPortalContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextUrl = useMemo(() => safeNextUrl(searchParams.get('next')), [searchParams]);
  const forcedStep = searchParams.get('step');

  const [checkingSession, setCheckingSession] = useState(true);
  const [step, setStep] = useState<'mobile' | 'otp' | 'profile'>('mobile');

  const [mobile, setMobile] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [sandboxOtp, setSandboxOtp] = useState('');
  const [resendTimer, setResendTimer] = useState(0);

  const [phases, setPhases] = useState<Phase[]>([]);
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [nationalCode, setNationalCode] = useState('');
  const [birthYear, setBirthYear] = useState('1386');
  const [birthMonth, setBirthMonth] = useState('01');
  const [birthDay, setBirthDay] = useState('01');
  const [gender, setGender] = useState<'MALE' | 'FEMALE' | ''>('');
  const [phaseId, setPhaseId] = useState('');
  const [parentMobile, setParentMobile] = useState('');

  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const otpInputRef = useRef<HTMLInputElement>(null);
  const otpFormRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    let active = true;
    async function init() {
      try {
        const [meRes, statusRes] = await Promise.all([
          fetch('/api/member/me'),
          fetch('/api/public/registration-status'),
        ]);
        const [meJson, statusJson] = await Promise.all([meRes.json(), statusRes.json()]);
        if (!active) return;

        if (statusJson.ok && statusJson.data.phases) {
          setPhases(statusJson.data.phases);
          if (statusJson.data.phases[0]) {
            setPhaseId((prev) => prev || statusJson.data.phases[0].id);
          }
        }

        if (meJson.ok && meJson.data.member) {
          const m = meJson.data.member;
          setMobile(m.mobile || '');
          if (m.firstName) setFirstName(m.firstName);
          if (m.lastName) setLastName(m.lastName);
          if (m.nationalCode) setNationalCode(m.nationalCode);
          if (m.gender) setGender(m.gender);
          if (m.phaseId) setPhaseId(m.phaseId);
          if (m.parentMobile) setParentMobile(m.parentMobile);
          if (m.birthDateJalali) {
            const parts = String(m.birthDateJalali).split('/');
            if (parts.length === 3) {
              setBirthYear(parts[0]);
              setBirthMonth(parts[1]);
              setBirthDay(parts[2]);
            }
          }

          if (!m.profileCompleted || forcedStep === 'profile') {
            setStep('profile');
          } else {
            router.replace(nextUrl);
            return;
          }
        }
      } finally {
        if (active) setCheckingSession(false);
      }
    }
    init();
    return () => {
      active = false;
    };
  }, [forcedStep, nextUrl, router]);

  useEffect(() => {
    if (resendTimer <= 0) return;
    const t = setTimeout(() => setResendTimer((v) => v - 1), 1000);
    return () => clearTimeout(t);
  }, [resendTimer]);

  // پشتیبانی استاندارد WebOTP برای پر کردن خودکار کد پیامکی
  useEffect(() => {
    if (step !== 'otp' || typeof window === 'undefined' || !('OTPCredential' in window)) {
      return;
    }
    const ac = new AbortController();
    (
      navigator.credentials as unknown as {
        get: (opts: unknown) => Promise<{ code?: string } | null>;
      }
    )
      .get({
        otp: { transport: ['sms'] },
        signal: ac.signal,
      })
      .then((cred) => {
        if (cred?.code) {
          const normalized = toAsciiDigits(cred.code).replace(/\D/g, '').slice(0, 6);
          setOtpCode(normalized);
          if (normalized.length === 6) {
            setTimeout(() => otpFormRef.current?.requestSubmit(), 60);
          }
        }
      })
      .catch(() => {});

    return () => ac.abort();
  }, [step]);

  async function requestOtp(targetMobile: string) {
    setErrorMsg('');
    setLoading(true);
    try {
      const res = await fetch('/api/member/auth/request-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mobile: targetMobile }),
      });
      const json = await res.json();
      if (!json.ok) {
        setErrorMsg(json.error || 'ارسال کد تأیید با خطا روبه‌رو شد.');
        return;
      }
      setMobile(json.data.mobile);
      setSandboxOtp(json.data.debugOtpCode || '');
      setOtpCode('');
      setResendTimer(30);
      setStep('otp');
      setTimeout(() => otpInputRef.current?.focus(), 60);
    } catch {
      setErrorMsg('ارتباط با سرور برقرار نشد. لطفاً دوباره تلاش کنید.');
    } finally {
      setLoading(false);
    }
  }

  async function handleRequestOtp(e: React.FormEvent) {
    e.preventDefault();
    await requestOtp(mobile);
  }

  async function handleVerifyOtp(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg('');
    const normalized = toAsciiDigits(otpCode).replace(/\D/g, '');
    if (normalized.length !== 6) {
      setErrorMsg('لطفاً کد ۶ رقمی پیامک‌شده را کامل وارد کنید.');
      return;
    }

    setLoading(true);
    try {
      const res = await fetch('/api/member/auth/verify-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mobile, code: normalized }),
      });
      const json = await res.json();
      if (!json.ok) {
        setErrorMsg(json.error || 'کد واردشده نادرست است.');
        return;
      }
      if (json.data.member?.profileCompleted) {
        router.push(nextUrl);
        router.refresh();
      } else {
        setStep('profile');
      }
    } catch {
      setErrorMsg('ارتباط با سرور برقرار نشد.');
    } finally {
      setLoading(false);
    }
  }

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg('');
    if (!gender) {
      setErrorMsg('لطفاً جنسیت خود را انتخاب کنید.');
      return;
    }

    setLoading(true);
    try {
      const birthDateJalali = `${birthYear}/${birthMonth}/${birthDay}`;
      const res = await fetch('/api/member/profile', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          firstName,
          lastName,
          nationalCode,
          birthDateJalali,
          gender,
          phaseId,
          parentMobile: parentMobile.trim() || null,
        }),
      });
      const json = await res.json();
      if (!json.ok) {
        setErrorMsg(json.error || 'ذخیره اطلاعات فردی با خطا روبه‌رو شد.');
        return;
      }
      router.push(nextUrl);
      router.refresh();
    } catch {
      setErrorMsg('ارتباط با سرور برقرار نشد.');
    } finally {
      setLoading(false);
    }
  }

  const years = Array.from({ length: 76 }, (_, i) => String(1399 - i));
  const months = JALALI_MONTHS.map((label, i) => ({
    value: String(i + 1).padStart(2, '0'),
    label,
  }));
  const days = Array.from({ length: 31 }, (_, i) => String(i + 1).padStart(2, '0'));
  const approxAge = 1405 - Number(birthYear);

  const stepIndex = step === 'mobile' ? 1 : step === 'otp' ? 2 : 3;

  return (
    <div className="min-h-screen bg-slate-50">
      <PublicHeader />
      <main className="mx-auto max-w-lg px-4 py-8 sm:py-10">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-800 text-white">
              {step === 'profile' ? (
                <UserCheck className="h-5 w-5" aria-hidden="true" />
              ) : (
                <KeyRound className="h-5 w-5" aria-hidden="true" />
              )}
            </span>
            <div>
              <h1 className="text-lg font-extrabold text-slate-900">
                {step === 'profile' ? 'تکمیل مشخصات فردی' : 'ورود و عضویت در سامانه'}
              </h1>
              <p className="text-xs text-slate-600">
                {step === 'mobile'
                  ? 'شماره همراه خود را وارد کنید تا کد تأیید برای شما پیامک شود.'
                  : step === 'otp'
                    ? 'کد ارسال‌شده به تلفن همراهتان را در کادر زیر بنویسید.'
                    : 'این مشخصات فقط یک بار ثبت می‌شود تا برای انتخاب مسجد آماده باشید.'}
              </p>
            </div>
          </div>

          <ol
            aria-label="مراحل ورود و ثبت‌نام"
            className="mt-5 grid grid-cols-3 gap-2 text-center text-xs font-medium"
          >
            {[
              { n: 1, title: 'شماره همراه' },
              { n: 2, title: 'کد تأیید' },
              { n: 3, title: 'تکمیل مشخصات' },
            ].map((item) => {
              const active = stepIndex === item.n;
              const passed = stepIndex > item.n;
              return (
                <li
                  key={item.n}
                  className={`rounded-xl border px-2 py-2 ${
                    active
                      ? 'border-emerald-800 bg-emerald-50 font-bold text-emerald-950'
                      : passed
                        ? 'border-emerald-200 bg-white text-emerald-800'
                        : 'border-slate-200 bg-slate-50 text-slate-500'
                  }`}
                >
                  {toPersianDigits(item.n)}. {item.title}
                </li>
              );
            })}
          </ol>

          {errorMsg ? (
            <div
              role="alert"
              className="mt-5 flex items-start gap-2 rounded-xl border border-red-300 bg-red-50 p-3 text-sm text-red-900"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-700" aria-hidden="true" />
              <span>{errorMsg}</span>
            </div>
          ) : null}

          {checkingSession ? (
            <div className="flex items-center justify-center gap-2 py-12 text-sm text-slate-500">
              <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
              <span>در حال بررسی وضعیت حساب...</span>
            </div>
          ) : step === 'mobile' ? (
            <form onSubmit={handleRequestOtp} className="mt-6 space-y-4">
              <div>
                <label htmlFor="auth-mobile" className="mb-1.5 block text-sm font-medium text-slate-800">
                  شماره همراه
                </label>
                <input
                  id="auth-mobile"
                  name="mobile"
                  type="tel"
                  inputMode="tel"
                  autoComplete="tel-national"
                  required
                  maxLength={11}
                  dir="ltr"
                  placeholder="09123456789"
                  value={mobile}
                  onChange={(e) => setMobile(e.target.value)}
                  className="min-h-12 w-full rounded-xl border border-slate-300 px-3.5 text-left text-base tracking-wide focus:border-emerald-700 focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-emerald-800 px-5 text-base font-bold text-white hover:bg-emerald-900 disabled:opacity-60"
              >
                {loading ? (
                  <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
                ) : (
                  <Phone className="h-4 w-4" aria-hidden="true" />
                )}
                <span>ارسال کد تأیید</span>
              </button>
            </form>
          ) : step === 'otp' ? (
            <form ref={otpFormRef} onSubmit={handleVerifyOtp} className="mt-6 space-y-4">
              {sandboxOtp ? (
                <div className="rounded-xl border border-amber-300 bg-amber-50 p-3.5 text-xs text-amber-950">
                  <p className="font-bold">حالت آزمایشی پیامک فعال است</p>
                  <p className="mt-1">
                    کد تأیید شما:{' '}
                    <strong className="font-mono text-base" dir="ltr">
                      {sandboxOtp}
                    </strong>
                  </p>
                </div>
              ) : null}

              <div>
                <p id="otp-hint" className="mb-2 text-xs leading-5 text-slate-600">
                  کد ۶ رقمی ارسال‌شده به شماره{' '}
                  <strong className="font-mono text-slate-900" dir="ltr">
                    {toPersianDigits(mobile)}
                  </strong>{' '}
                  را وارد کنید.
                </p>
                <label htmlFor="auth-otp" className="mb-1.5 block text-sm font-medium text-slate-800">
                  کد تأیید پیامکی
                </label>
                <input
                  ref={otpInputRef}
                  id="auth-otp"
                  name="otp"
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  pattern="\d{6}"
                  maxLength={6}
                  required
                  dir="ltr"
                  aria-describedby="otp-hint"
                  placeholder="------"
                  value={otpCode}
                  onChange={(e) => setOtpCode(toAsciiDigits(e.target.value).replace(/\D/g, '').slice(0, 6))}
                  className="min-h-13 w-full rounded-xl border border-slate-300 px-4 text-center font-mono text-2xl font-bold tracking-[0.5em] focus:border-emerald-700 focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-emerald-800 px-5 text-base font-bold text-white hover:bg-emerald-900 disabled:opacity-60"
              >
                {loading ? (
                  <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
                ) : (
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                )}
                <span>تأیید و ادامه</span>
              </button>

              <div className="flex items-center justify-between pt-1 text-xs">
                <button
                  type="button"
                  onClick={() => {
                    setErrorMsg('');
                    setStep('mobile');
                  }}
                  className="text-slate-600 hover:text-slate-900 hover:underline"
                >
                  تغییر شماره همراه
                </button>
                {resendTimer > 0 ? (
                  <span className="text-slate-500">
                    ارسال دوباره تا {toPersianDigits(resendTimer)} ثانیه دیگر
                  </span>
                ) : (
                  <button
                    type="button"
                    disabled={loading}
                    onClick={() => requestOtp(mobile)}
                    className="font-bold text-emerald-800 hover:underline"
                  >
                    ارسال دوباره کد
                  </button>
                )}
              </div>
            </form>
          ) : (
            <form onSubmit={handleSaveProfile} className="mt-6 space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="pFirst" className="mb-1.5 block text-sm font-medium text-slate-800">
                    نام <span className="text-red-600">*</span>
                  </label>
                  <input
                    id="pFirst"
                    type="text"
                    required
                    autoComplete="given-name"
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value)}
                    className="min-h-12 w-full rounded-xl border border-slate-300 px-3.5 text-base"
                  />
                </div>
                <div>
                  <label htmlFor="pLast" className="mb-1.5 block text-sm font-medium text-slate-800">
                    نام خانوادگی <span className="text-red-600">*</span>
                  </label>
                  <input
                    id="pLast"
                    type="text"
                    required
                    autoComplete="family-name"
                    value={lastName}
                    onChange={(e) => setLastName(e.target.value)}
                    className="min-h-12 w-full rounded-xl border border-slate-300 px-3.5 text-base"
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="pNid" className="mb-1.5 block text-sm font-medium text-slate-800">
                    کد ملی <span className="text-red-600">*</span>
                  </label>
                  <input
                    id="pNid"
                    type="text"
                    inputMode="numeric"
                    maxLength={10}
                    required
                    dir="ltr"
                    placeholder="0012345678"
                    value={nationalCode}
                    onChange={(e) => setNationalCode(e.target.value)}
                    className="min-h-12 w-full rounded-xl border border-slate-300 px-3.5 text-left text-base"
                  />
                </div>
                <div>
                  <label htmlFor="pPhase" className="mb-1.5 block text-sm font-medium text-slate-800">
                    فاز محل سکونت در پردیس <span className="text-red-600">*</span>
                  </label>
                  <select
                    id="pPhase"
                    required
                    value={phaseId}
                    onChange={(e) => setPhaseId(e.target.value)}
                    className="min-h-12 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-base"
                  >
                    {phases.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <span className="mb-1.5 block text-sm font-medium text-slate-800">
                  جنسیت <span className="text-red-600">*</span>
                </span>
                <div className="grid grid-cols-2 gap-3">
                  <label className="flex min-h-12 cursor-pointer items-center gap-2.5 rounded-xl border border-slate-300 px-4 text-sm font-medium has-[:checked]:border-emerald-800 has-[:checked]:bg-emerald-50">
                    <input
                      type="radio"
                      name="profile-gender"
                      value="MALE"
                      checked={gender === 'MALE'}
                      onChange={() => setGender('MALE')}
                      className="h-4 w-4 accent-emerald-800"
                    />
                    <span>آقا (برادر)</span>
                  </label>
                  <label className="flex min-h-12 cursor-pointer items-center gap-2.5 rounded-xl border border-slate-300 px-4 text-sm font-medium has-[:checked]:border-emerald-800 has-[:checked]:bg-emerald-50">
                    <input
                      type="radio"
                      name="profile-gender"
                      value="FEMALE"
                      checked={gender === 'FEMALE'}
                      onChange={() => setGender('FEMALE')}
                      className="h-4 w-4 accent-emerald-800"
                    />
                    <span>خانم (خواهر)</span>
                  </label>
                </div>
              </div>

              <div>
                <span className="mb-1.5 block text-sm font-medium text-slate-800">
                  تاریخ تولد (شمسی) <span className="text-red-600">*</span>
                </span>
                <div className="grid grid-cols-3 gap-2.5">
                  <select
                    aria-label="روز تولد"
                    value={birthDay}
                    onChange={(e) => setBirthDay(e.target.value)}
                    className="min-h-12 rounded-xl border border-slate-300 bg-white px-2.5 text-sm"
                  >
                    {days.map((d) => (
                      <option key={d} value={d}>
                        {toPersianDigits(d)}
                      </option>
                    ))}
                  </select>
                  <select
                    aria-label="ماه تولد"
                    value={birthMonth}
                    onChange={(e) => setBirthMonth(e.target.value)}
                    className="min-h-12 rounded-xl border border-slate-300 bg-white px-2.5 text-sm"
                  >
                    {months.map((m) => (
                      <option key={m.value} value={m.value}>
                        {m.label}
                      </option>
                    ))}
                  </select>
                  <select
                    aria-label="سال تولد"
                    value={birthYear}
                    onChange={(e) => setBirthYear(e.target.value)}
                    className="min-h-12 rounded-xl border border-slate-300 bg-white px-2.5 text-sm"
                  >
                    {years.map((y) => (
                      <option key={y} value={y}>
                        {toPersianDigits(y)}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {approxAge < 19 ? (
                <div>
                  <label htmlFor="pParentMob" className="mb-1.5 block text-sm font-medium text-slate-800">
                    شماره تماس ولی (برای افراد زیر ۱۸ سال ضروری است)
                  </label>
                  <input
                    id="pParentMob"
                    type="tel"
                    inputMode="tel"
                    maxLength={11}
                    dir="ltr"
                    placeholder="09120000000"
                    value={parentMobile}
                    onChange={(e) => setParentMobile(e.target.value)}
                    className="min-h-12 w-full rounded-xl border border-slate-300 px-3.5 text-left text-base"
                  />
                </div>
              ) : null}

              <button
                type="submit"
                disabled={loading}
                className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-emerald-800 px-5 text-base font-bold text-white hover:bg-emerald-900 disabled:opacity-60"
              >
                {loading ? <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" /> : null}
                <span>ذخیره اطلاعات و ادامه</span>
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              </button>
            </form>
          )}

          <div className="mt-5 border-t border-slate-100 pt-4 text-center text-xs text-slate-500">
            <Link href="/" className="hover:underline">
              بازگشت به صفحه اصلی
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}

export default function AuthPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-slate-50">
          <PublicHeader />
          <main className="mx-auto max-w-lg px-4 py-12 text-center text-sm text-slate-500">
            در حال بارگذاری...
          </main>
        </div>
      }
    >
      <AuthPortalContent />
    </Suspense>
  );
}
