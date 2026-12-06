'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  AlertCircle,
  CheckCircle2,
  CreditCard,
  Edit3,
  HandHeart,
  Loader2,
  LogOut,
  Phone,
  UserPlus,
} from 'lucide-react';
import { PublicHeader, StatusBadge } from '@/components/PublicHeader';
import { FAMILY_ROLE_LABELS, GENDER_LABELS, PROGRAM_TYPE_LABELS } from '@/lib/labels';
import { formatJalaliDateTime, formatToman, toPersianDigits } from '@/lib/jalali';

interface MemberInfo {
  memberId: string;
  mobile: string;
  fullName: string | null;
  firstName: string | null;
  lastName: string | null;
  nationalCode: string | null;
  birthDateJalali: string | null;
  gender: 'MALE' | 'FEMALE' | null;
  phaseId: string | null;
  phaseName: string | null;
  parentMobile: string | null;
  profileCompleted: boolean;
}

interface Phase {
  id: string;
  name: string;
}

interface MemberRegRow {
  id: string;
  firstName: string;
  lastName: string;
  nationalCode: string;
  computedAge: number;
  status: string;
  statusReason: string | null;
  feeSnapshotToman: number;
  familyRole: string | null;
  createdAt: string;
  mosqueName: string;
  mosqueAddress: string;
  cycleTitle: string;
  programType: string;
  cardVerifyToken: string | null;
  cardNumber: string | null;
}

interface ServantRow {
  id: string;
  firstName: string;
  lastName: string;
  roleTitle: string;
  status: string;
  statusReason: string | null;
  createdAt: string;
  mosqueName: string;
  cycleTitle: string;
  cardVerifyToken: string | null;
  cardNumber: string | null;
}

export default function MemberAccountPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [member, setMember] = useState<MemberInfo | null>(null);
  const [registrations, setRegistrations] = useState<MemberRegRow[]>([]);
  const [servantRequests, setServantRequests] = useState<ServantRow[]>([]);
  const [phases, setPhases] = useState<Phase[]>([]);

  const [editingProfile, setEditingProfile] = useState(false);
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [nationalCode, setNationalCode] = useState('');
  const [birthDateJalali, setBirthDateJalali] = useState('');
  const [gender, setGender] = useState<'MALE' | 'FEMALE'>('MALE');
  const [phaseId, setPhaseId] = useState('');
  const [parentMobile, setParentMobile] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileMsg, setProfileMsg] = useState('');
  const [profileErr, setProfileErr] = useState('');

  useEffect(() => {
    async function load() {
      try {
        const [res, statusRes] = await Promise.all([
          fetch('/api/member/registrations'),
          fetch('/api/public/registration-status'),
        ]);
        if (res.status === 401) {
          router.replace('/auth?next=/account');
          return;
        }
        const [json, statusJson] = await Promise.all([res.json(), statusRes.json()]);
        if (statusJson.ok && statusJson.data.phases) {
          setPhases(statusJson.data.phases);
        }
        if (json.ok) {
          const m = json.data.member as MemberInfo;
          setMember(m);
          setRegistrations(json.data.registrations || []);
          setServantRequests(json.data.servantRequests || []);
          setFirstName(m.firstName || '');
          setLastName(m.lastName || '');
          setNationalCode(m.nationalCode || '');
          setBirthDateJalali(m.birthDateJalali || '1386/01/01');
          setGender(m.gender || 'MALE');
          setPhaseId(m.phaseId || statusJson.data?.phases?.[0]?.id || '');
          setParentMobile(m.parentMobile || '');
          if (!m.profileCompleted) {
            setEditingProfile(true);
          }
        }
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [router]);

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    setProfileErr('');
    setProfileMsg('');
    setSavingProfile(true);
    try {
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
        setProfileErr(json.error || 'ویرایش اطلاعات انجام نشد.');
        return;
      }
      setMember(json.data.member);
      setEditingProfile(false);
      setProfileMsg('مشخصات شما با موفقیت به‌روز شد.');
    } catch {
      setProfileErr('ارتباط با سرور برقرار نشد.');
    } finally {
      setSavingProfile(false);
    }
  }

  async function handleLogout() {
    await fetch('/api/member/auth/logout', { method: 'POST' });
    router.push('/');
    router.refresh();
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <PublicHeader />
      <main className="mx-auto max-w-4xl space-y-6 px-4 py-8">
        {loading ? (
          <div className="flex items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-white p-10 text-sm text-slate-500">
            <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
            <span>در حال دریافت اطلاعات حساب کاربری...</span>
          </div>
        ) : member ? (
          <>
            <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
              <div className="flex items-center gap-3">
                <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-800 text-white">
                  <Phone className="h-5 w-5" aria-hidden="true" />
                </span>
                <div>
                  <h1 className="text-lg font-extrabold text-slate-900">
                    {member.fullName || 'حساب کاربری من'}
                  </h1>
                  <p className="text-xs text-slate-600">
                    شماره همراه:{' '}
                    <strong className="font-mono" dir="ltr">
                      {toPersianDigits(member.mobile)}
                    </strong>
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                <Link
                  href="/register"
                  className="inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-emerald-800 px-4 text-sm font-bold text-white hover:bg-emerald-900"
                >
                  <UserPlus className="h-4 w-4" aria-hidden="true" />
                  <span>ثبت‌نام در مسجد</span>
                </Link>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-3.5 text-sm font-semibold text-red-800 hover:bg-red-100"
                >
                  <LogOut className="h-4 w-4" aria-hidden="true" />
                  <span>خروج</span>
                </button>
              </div>
            </section>

            {/* بخش مشخصات فردی */}
            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-base font-bold text-slate-900">مشخصات فردی</h2>
                <button
                  type="button"
                  onClick={() => {
                    setProfileErr('');
                    setProfileMsg('');
                    setEditingProfile((v) => !v);
                  }}
                  className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-slate-200 px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{editingProfile ? 'بستن فرم ویرایش' : 'ویرایش مشخصات'}</span>
                </button>
              </div>

              {profileMsg ? (
                <div className="mt-3 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs font-medium text-emerald-900">
                  <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{profileMsg}</span>
                </div>
              ) : null}

              {editingProfile ? (
                <form onSubmit={handleSaveProfile} className="mt-4 space-y-4 border-t border-slate-100 pt-4">
                  {profileErr ? (
                    <div
                      role="alert"
                      className="flex items-center gap-2 rounded-xl border border-red-300 bg-red-50 p-3 text-xs text-red-900"
                    >
                      <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>{profileErr}</span>
                    </div>
                  ) : null}

                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <label htmlFor="acFirst" className="mb-1 block text-xs font-medium text-slate-700">
                        نام
                      </label>
                      <input
                        id="acFirst"
                        required
                        value={firstName}
                        onChange={(e) => setFirstName(e.target.value)}
                        className="min-h-11 w-full rounded-xl border border-slate-300 px-3 text-sm"
                      />
                    </div>
                    <div>
                      <label htmlFor="acLast" className="mb-1 block text-xs font-medium text-slate-700">
                        نام خانوادگی
                      </label>
                      <input
                        id="acLast"
                        required
                        value={lastName}
                        onChange={(e) => setLastName(e.target.value)}
                        className="min-h-11 w-full rounded-xl border border-slate-300 px-3 text-sm"
                      />
                    </div>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-3">
                    <div>
                      <label htmlFor="acNid" className="mb-1 block text-xs font-medium text-slate-700">
                        کد ملی
                      </label>
                      <input
                        id="acNid"
                        required
                        inputMode="numeric"
                        maxLength={10}
                        dir="ltr"
                        value={nationalCode}
                        onChange={(e) => setNationalCode(e.target.value)}
                        className="min-h-11 w-full rounded-xl border border-slate-300 px-3 text-left text-sm"
                      />
                    </div>
                    <div>
                      <label htmlFor="acBirth" className="mb-1 block text-xs font-medium text-slate-700">
                        تاریخ تولد (مثل 1386/01/15)
                      </label>
                      <input
                        id="acBirth"
                        required
                        dir="ltr"
                        placeholder="1386/01/15"
                        value={birthDateJalali}
                        onChange={(e) => setBirthDateJalali(e.target.value)}
                        className="min-h-11 w-full rounded-xl border border-slate-300 px-3 text-left text-sm"
                      />
                    </div>
                    <div>
                      <label htmlFor="acGender" className="mb-1 block text-xs font-medium text-slate-700">
                        جنسیت
                      </label>
                      <select
                        id="acGender"
                        value={gender}
                        onChange={(e) => setGender(e.target.value as 'MALE' | 'FEMALE')}
                        className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm"
                      >
                        <option value="MALE">آقا (برادر)</option>
                        <option value="FEMALE">خانم (خواهر)</option>
                      </select>
                    </div>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <label htmlFor="acPhase" className="mb-1 block text-xs font-medium text-slate-700">
                        فاز محل سکونت
                      </label>
                      <select
                        id="acPhase"
                        required
                        value={phaseId}
                        onChange={(e) => setPhaseId(e.target.value)}
                        className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm"
                      >
                        {phases.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label htmlFor="acParent" className="mb-1 block text-xs font-medium text-slate-700">
                        شماره تماس ولی (اختیاری بالای ۱۸ سال)
                      </label>
                      <input
                        id="acParent"
                        type="tel"
                        inputMode="tel"
                        maxLength={11}
                        dir="ltr"
                        value={parentMobile}
                        onChange={(e) => setParentMobile(e.target.value)}
                        className="min-h-11 w-full rounded-xl border border-slate-300 px-3 text-left text-sm"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={savingProfile}
                    className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-emerald-800 px-4 text-xs font-bold text-white hover:bg-emerald-900 disabled:opacity-60"
                  >
                    {savingProfile ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
                    <span>ذخیره تغییرات</span>
                  </button>
                </form>
              ) : (
                <dl className="mt-4 grid gap-3 rounded-xl bg-slate-50 p-4 text-xs sm:grid-cols-3 lg:grid-cols-5">
                  <div>
                    <dt className="text-slate-500">کد ملی</dt>
                    <dd className="mt-0.5 font-mono font-semibold text-slate-900" dir="ltr">
                      {toPersianDigits(member.nationalCode || '—')}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">تاریخ تولد</dt>
                    <dd className="mt-0.5 font-mono font-semibold text-slate-900" dir="ltr">
                      {toPersianDigits(member.birthDateJalali || '—')}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">جنسیت</dt>
                    <dd className="mt-0.5 font-medium text-slate-900">
                      {member.gender ? GENDER_LABELS[member.gender] : '—'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">محل سکونت</dt>
                    <dd className="mt-0.5 font-medium text-slate-900">{member.phaseName || '—'}</dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">تماس ولی</dt>
                    <dd className="mt-0.5 font-mono font-medium text-slate-900" dir="ltr">
                      {member.parentMobile ? toPersianDigits(member.parentMobile) : 'ثبت نشده'}
                    </dd>
                  </div>
                </dl>
              )}
            </section>

            {/* ثبت‌نام‌های اعتکاف */}
            <section className="space-y-4">
              <h2 className="text-lg font-bold text-slate-900">
                ثبت‌نام‌های اعتکاف شما ({toPersianDigits(registrations.length)})
              </h2>

              {registrations.length === 0 ? (
                <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center">
                  <p className="text-sm text-slate-600">
                    هنوز در هیچ مسجدی برای اعتکاف ثبت‌نام نکرده‌اید.
                  </p>
                  <Link
                    href="/register"
                    className="mt-4 inline-flex min-h-11 items-center gap-2 rounded-xl bg-emerald-800 px-5 text-sm font-bold text-white hover:bg-emerald-900"
                  >
                    <UserPlus className="h-4 w-4" aria-hidden="true" />
                    <span>انتخاب مسجد و ثبت‌نام</span>
                  </Link>
                </div>
              ) : (
                <div className="space-y-4">
                  {registrations.map((r) => (
                    <article
                      key={r.id}
                      className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <h3 className="text-base font-bold text-slate-900">
                            {r.firstName} {r.lastName}
                            {r.familyRole ? ` (${FAMILY_ROLE_LABELS[r.familyRole]})` : ''}
                          </h3>
                          <p className="text-xs text-slate-500">
                            {r.cycleTitle} • ثبت در تاریخ {formatJalaliDateTime(r.createdAt)}
                          </p>
                        </div>
                        <StatusBadge status={r.status} />
                      </div>

                      <dl className="mt-4 grid gap-3 rounded-xl bg-slate-50 p-4 text-xs sm:grid-cols-3">
                        <div>
                          <dt className="text-slate-500">مسجد انتخابی</dt>
                          <dd className="mt-0.5 font-semibold text-slate-900">{r.mosqueName}</dd>
                        </div>
                        <div>
                          <dt className="text-slate-500">نوع برنامه</dt>
                          <dd className="mt-0.5 font-medium">
                            {PROGRAM_TYPE_LABELS[r.programType] || r.programType}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-slate-500">هزینه</dt>
                          <dd className="mt-0.5 font-semibold">{formatToman(r.feeSnapshotToman)}</dd>
                        </div>
                      </dl>

                      {r.statusReason ? (
                        <p className="mt-3 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-900">
                          توضیح مدیر مسجد: {r.statusReason}
                        </p>
                      ) : null}

                      {r.status === 'APPROVED' && r.cardVerifyToken ? (
                        <div className="mt-4">
                          <Link
                            href={`/card/${r.cardVerifyToken}`}
                            className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-emerald-800 px-4 text-sm font-bold text-white hover:bg-emerald-900"
                          >
                            <CreditCard className="h-4 w-4" aria-hidden="true" />
                            <span>
                              مشاهده کارت دیجیتال ({toPersianDigits(r.cardNumber)})
                            </span>
                          </Link>
                        </div>
                      ) : null}
                    </article>
                  ))}
                </div>
              )}
            </section>

            {/* درخواست‌های خادمی */}
            {servantRequests.length > 0 ? (
              <section className="space-y-4">
                <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900">
                  <HandHeart className="h-5 w-5 text-blue-900" aria-hidden="true" />
                  <span>درخواست‌های خادمی ({toPersianDigits(servantRequests.length)})</span>
                </h2>
                <div className="space-y-3">
                  {servantRequests.map((s) => (
                    <article
                      key={s.id}
                      className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <h3 className="text-base font-bold text-slate-900">
                            {s.mosqueName} — {s.roleTitle}
                          </h3>
                          <p className="text-xs text-slate-500">
                            {s.cycleTitle} • تاریخ ثبت: {formatJalaliDateTime(s.createdAt)}
                          </p>
                        </div>
                        <StatusBadge status={s.status} />
                      </div>
                      {s.statusReason ? (
                        <p className="mt-3 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-900">
                          توضیح مدیر مسجد: {s.statusReason}
                        </p>
                      ) : null}
                      {s.status === 'APPROVED' && s.cardVerifyToken ? (
                        <div className="mt-3">
                          <Link
                            href={`/card/${s.cardVerifyToken}`}
                            className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-blue-900 px-4 text-xs font-bold text-white hover:bg-blue-950"
                          >
                            <CreditCard className="h-4 w-4" aria-hidden="true" />
                            <span>مشاهده کارت خادمی ({toPersianDigits(s.cardNumber)})</span>
                          </Link>
                        </div>
                      ) : null}
                    </article>
                  ))}
                </div>
              </section>
            ) : null}
          </>
        ) : null}
      </main>
    </div>
  );
}
