'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  MapPin,
  UserCheck,
  UserPlus,
  Users,
} from 'lucide-react';
import { PublicHeader } from '@/components/PublicHeader';
import { PROGRAM_TYPE_LABELS } from '@/lib/labels';
import { formatToman, toPersianDigits } from '@/lib/jalali';

interface Phase {
  id: string;
  name: string;
}

interface MemberProfile {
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

interface EligibleMosque {
  id: string;
  mosqueId: string;
  mosqueName: string;
  mosqueAddress: string;
  mosquePhone: string | null;
  programType: string;
  titleSuffix: string | null;
  acceptedGender: string;
  minAge: number;
  maxAge: number;
  capacity: number;
  remainingCapacity: number;
  feeToman: number;
  description: string | null;
  isFull: boolean;
}

interface RegistrationSuccess {
  registration: {
    id: string;
    firstName: string;
    lastName: string;
    familyGroupId: string | null;
    familyRole: string | null;
  };
  mosqueName: string;
  cycleTitle: string;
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

export default function RegisterPage() {
  const router = useRouter();
  const [loadingInit, setLoadingInit] = useState(true);
  const [member, setMember] = useState<MemberProfile | null>(null);
  const [windowStatus, setWindowStatus] = useState<string>('OPEN');
  const [windowMessage, setWindowMessage] = useState<string>('');
  const [cycleTitle, setCycleTitle] = useState<string>('');
  const [phases, setPhases] = useState<Phase[]>([]);
  const [enablePhoto, setEnablePhoto] = useState(false);

  const [mode, setMode] = useState<'SELF' | 'COMPANION'>('SELF');
  const [successData, setSuccessData] = useState<RegistrationSuccess | null>(null);

  // وضعیت انتخاب مسجد برای «خودم»
  const [selfMosques, setSelfMosques] = useState<EligibleMosque[]>([]);
  const [selfAge, setSelfAge] = useState<number | null>(null);
  const [selectedMosqueId, setSelectedMosqueId] = useState('');
  const [familyRole, setFamilyRole] = useState<'PARENT' | 'CHILD'>('PARENT');
  const [parentNationalCode, setParentNationalCode] = useState('');
  const [photoFile, setPhotoFile] = useState<File | null>(null);

  // فیلدهای «همراه خانوادگی»
  const [companionStep, setCompanionStep] = useState<1 | 2>(1);
  const [cFirstName, setCFirstName] = useState('');
  const [cLastName, setCLastName] = useState('');
  const [cNationalCode, setCNationalCode] = useState('');
  const [cBirthYear, setCBirthYear] = useState('1391');
  const [cBirthMonth, setCBirthMonth] = useState('01');
  const [cBirthDay, setCBirthDay] = useState('01');
  const [cGender, setCGender] = useState<'MALE' | 'FEMALE' | ''>('');
  const [cMobile, setCMobile] = useState('');
  const [cPhaseId, setCPhaseId] = useState('');
  const [cParentMobile, setCParentMobile] = useState('');
  const [cRequiresParentMobile, setCRequiresParentMobile] = useState(false);
  const [cComputedAge, setCComputedAge] = useState<number | null>(null);
  const [companionMosques, setCompanionMosques] = useState<EligibleMosque[]>([]);
  const [linkedFamilyGroupId, setLinkedFamilyGroupId] = useState<string | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const [meRes, statusRes] = await Promise.all([
          fetch('/api/member/me'),
          fetch('/api/public/registration-status'),
        ]);
        const [meJson, statusJson] = await Promise.all([meRes.json(), statusRes.json()]);
        if (!active) return;

        const m = meJson.ok ? (meJson.data.member as MemberProfile | null) : null;
        if (!m) {
          router.replace('/auth?next=/register');
          return;
        }
        if (!m.profileCompleted || !m.gender || !m.birthDateJalali) {
          router.replace('/auth?step=profile&next=/register');
          return;
        }

        setMember(m);
        setCMobile(m.mobile);
        setCParentMobile(m.mobile);
        if (m.phaseId) setCPhaseId(m.phaseId);

        if (statusJson.ok) {
          setWindowStatus(statusJson.data.windowStatus);
          setWindowMessage(statusJson.data.message);
          setCycleTitle(statusJson.data.cycle?.title || '');
          setPhases(statusJson.data.phases || []);
          setEnablePhoto(Boolean(statusJson.data.settings?.enableApplicantPhoto));
          if (!m.phaseId && statusJson.data.phases?.[0]) {
            setCPhaseId(statusJson.data.phases[0].id);
          }

          if (statusJson.data.windowStatus === 'OPEN') {
            const eligRes = await fetch('/api/public/eligible-mosques', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                gender: m.gender,
                birthDateJalali: m.birthDateJalali,
              }),
            });
            const eligJson = await eligRes.json();
            if (active && eligJson.ok) {
              setSelfMosques(eligJson.data.eligibleMosques || []);
              setSelfAge(eligJson.data.computedAge ?? null);
              setFamilyRole((eligJson.data.computedAge ?? 20) >= 18 ? 'PARENT' : 'CHILD');
            }
          }
        }
      } catch {
        setErrorMsg('ارتباط با سرور برقرار نشد. لطفاً صفحه را دوباره بارگذاری کنید.');
      } finally {
        if (active) setLoadingInit(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [router]);

  const activeMosques = mode === 'SELF' ? selfMosques : companionMosques;
  const selectedMosque = activeMosques.find((m) => m.id === selectedMosqueId) || null;
  const isSelectedFamilyProgram =
    selectedMosque?.programType === 'MOTHER_CHILD' ||
    selectedMosque?.programType === 'FATHER_CHILD';

  function switchMode(nextMode: 'SELF' | 'COMPANION') {
    setErrorMsg('');
    setSelectedMosqueId('');
    setPhotoFile(null);
    setMode(nextMode);
    if (nextMode === 'SELF' && selfAge !== null) {
      setFamilyRole(selfAge >= 18 ? 'PARENT' : 'CHILD');
    } else if (nextMode === 'COMPANION') {
      setCompanionStep(1);
    }
  }

  async function handleSelfSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg('');
    if (!selectedMosqueId) {
      setErrorMsg('لطفاً یکی از مساجد فهرست زیر را انتخاب کنید.');
      return;
    }

    setSubmitting(true);
    try {
      let res: Response;
      if (photoFile && enablePhoto) {
        const fd = new FormData();
        fd.append('registerFor', 'SELF');
        fd.append('cycleMosqueId', selectedMosqueId);
        if (isSelectedFamilyProgram) {
          fd.append('familyRole', familyRole);
          if (parentNationalCode.trim()) fd.append('parentNationalCode', parentNationalCode);
          if (linkedFamilyGroupId) fd.append('familyGroupId', linkedFamilyGroupId);
        }
        fd.append('photo', photoFile);
        res = await fetch('/api/public/register', { method: 'POST', body: fd });
      } else {
        res = await fetch('/api/public/register', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            registerFor: 'SELF',
            cycleMosqueId: selectedMosqueId,
            familyRole: isSelectedFamilyProgram ? familyRole : null,
            parentNationalCode: isSelectedFamilyProgram && parentNationalCode.trim()
              ? parentNationalCode
              : null,
            familyGroupId: isSelectedFamilyProgram ? linkedFamilyGroupId : null,
          }),
        });
      }

      const json = await res.json();
      if (!json.ok) {
        setErrorMsg(json.error || 'ثبت‌نام انجام نشد.');
        return;
      }
      setSuccessData(json.data);
    } catch {
      setErrorMsg('ارتباط با سرور برقرار نشد.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCompanionFindMosques(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg('');
    if (!cGender) {
      setErrorMsg('لطفاً جنسیت همراه را انتخاب کنید.');
      return;
    }
    setSubmitting(true);
    try {
      const birthDateJalali = `${cBirthYear}/${cBirthMonth}/${cBirthDay}`;
      const res = await fetch('/api/public/eligible-mosques', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ gender: cGender, birthDateJalali }),
      });
      const json = await res.json();
      if (!json.ok) {
        setErrorMsg(json.error || 'بررسی مساجد با خطا روبه‌رو شد.');
        return;
      }
      setCComputedAge(json.data.computedAge);
      setCRequiresParentMobile(Boolean(json.data.requiresParentMobile));
      setCompanionMosques(json.data.eligibleMosques || []);
      setFamilyRole((json.data.computedAge ?? 10) >= 18 ? 'PARENT' : 'CHILD');
      setSelectedMosqueId('');
      setCompanionStep(2);
    } catch {
      setErrorMsg('ارتباط با سرور برقرار نشد.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCompanionSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg('');
    if (!selectedMosqueId) {
      setErrorMsg('لطفاً یک مسجد را برای همراه انتخاب کنید.');
      return;
    }
    if (cRequiresParentMobile && !cParentMobile.trim()) {
      setErrorMsg('برای افراد زیر ۱۸ سال وارد کردن شماره تماس ولی ضروری است.');
      return;
    }

    setSubmitting(true);
    try {
      const birthDateJalali = `${cBirthYear}/${cBirthMonth}/${cBirthDay}`;
      let res: Response;
      if (photoFile && enablePhoto) {
        const fd = new FormData();
        fd.append('registerFor', 'COMPANION');
        fd.append('firstName', cFirstName);
        fd.append('lastName', cLastName);
        fd.append('nationalCode', cNationalCode);
        fd.append('birthDateJalali', birthDateJalali);
        fd.append('gender', cGender);
        fd.append('mobile', cMobile);
        fd.append('phaseId', cPhaseId);
        fd.append('parentMobile', cParentMobile);
        fd.append('cycleMosqueId', selectedMosqueId);
        if (isSelectedFamilyProgram) {
          fd.append('familyRole', familyRole);
          if (parentNationalCode.trim()) fd.append('parentNationalCode', parentNationalCode);
          if (linkedFamilyGroupId) fd.append('familyGroupId', linkedFamilyGroupId);
        }
        fd.append('photo', photoFile);
        res = await fetch('/api/public/register', { method: 'POST', body: fd });
      } else {
        res = await fetch('/api/public/register', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            registerFor: 'COMPANION',
            firstName: cFirstName,
            lastName: cLastName,
            nationalCode: cNationalCode,
            birthDateJalali,
            gender: cGender,
            mobile: cMobile,
            phaseId: cPhaseId,
            parentMobile: cParentMobile.trim() || null,
            cycleMosqueId: selectedMosqueId,
            familyRole: isSelectedFamilyProgram ? familyRole : null,
            parentNationalCode: isSelectedFamilyProgram && parentNationalCode.trim()
              ? parentNationalCode
              : null,
            familyGroupId: isSelectedFamilyProgram ? linkedFamilyGroupId : null,
          }),
        });
      }
      const json = await res.json();
      if (!json.ok) {
        setErrorMsg(json.error || 'ثبت‌نام همراه انجام نشد.');
        return;
      }
      setSuccessData(json.data);
    } catch {
      setErrorMsg('ارتباط با سرور برقرار نشد.');
    } finally {
      setSubmitting(false);
    }
  }

  function startLinkedCompanion() {
    if (!successData || !member) return;
    setLinkedFamilyGroupId(successData.registration.familyGroupId);
    if (member.nationalCode) {
      setParentNationalCode(member.nationalCode);
    }
    setSuccessData(null);
    setCFirstName('');
    setCLastName('');
    setCNationalCode('');
    setCGender('');
    setPhotoFile(null);
    setSelectedMosqueId('');
    setCompanionStep(1);
    setMode('COMPANION');
  }

  const years = Array.from({ length: 76 }, (_, i) => String(1399 - i));
  const months = JALALI_MONTHS.map((label, i) => ({
    value: String(i + 1).padStart(2, '0'),
    label,
  }));
  const days = Array.from({ length: 31 }, (_, i) => String(i + 1).padStart(2, '0'));

  function renderMosqueList(list: EligibleMosque[], age: number | null) {
    return (
      <div className="space-y-4">
        {age !== null ? (
          <div className="rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-sm text-blue-950">
            بر اساس تاریخ تولد و جنسیت ثبت‌شده (سن در شروع اعتکاف: <strong>{toPersianDigits(age)} سال</strong>)،
            مساجد متناسب با شرایط شما نمایش داده شده است.
          </div>
        ) : null}

        {list.length === 0 ? (
          <div className="rounded-xl border border-amber-300 bg-amber-50 p-5 text-sm text-amber-950">
            با توجه به سن و جنسیت فعلی، مسجدی در این دوره تعریف نشده است.
          </div>
        ) : (
          <fieldset className="space-y-3">
            <legend className="text-sm font-bold text-slate-900">
              یک مسجد را انتخاب کنید:
            </legend>
            {list.map((m) => (
              <label
                key={m.id}
                className={`block rounded-2xl border p-4 transition ${
                  m.isFull
                    ? 'cursor-not-allowed border-slate-200 bg-slate-100 opacity-75'
                    : 'cursor-pointer border-slate-300 bg-white hover:border-emerald-600 has-[:checked]:border-emerald-800 has-[:checked]:bg-emerald-50/70'
                }`}
              >
                <div className="flex items-start gap-3">
                  <input
                    type="radio"
                    name="cycleMosqueId"
                    value={m.id}
                    disabled={m.isFull}
                    checked={selectedMosqueId === m.id}
                    onChange={() => setSelectedMosqueId(m.id)}
                    className="mt-1 h-4 w-4 accent-emerald-800"
                  />
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-base font-bold text-slate-900">
                        {m.mosqueName}
                        {m.titleSuffix ? ` (${m.titleSuffix})` : ''}
                      </span>
                      {m.isFull ? (
                        <span className="rounded-full bg-red-100 px-2.5 py-0.5 text-xs font-bold text-red-800">
                          تکمیل ظرفیت
                        </span>
                      ) : (
                        <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-bold text-emerald-900">
                          ظرفیت باقی‌مانده: {toPersianDigits(m.remainingCapacity)} نفر
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-600">
                      <span>
                        برنامه: <strong>{PROGRAM_TYPE_LABELS[m.programType] || m.programType}</strong>
                      </span>
                      <span>
                        محدوده سنی: {toPersianDigits(m.minAge)} تا {toPersianDigits(m.maxAge)} سال
                      </span>
                      <span>
                        هزینه: <strong>{formatToman(m.feeToman)}</strong>
                      </span>
                    </div>

                    <p className="flex items-center gap-1 text-xs text-slate-500">
                      <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>{m.mosqueAddress}</span>
                    </p>

                    {m.description ? (
                      <p className="rounded-lg bg-slate-50 p-2.5 text-xs leading-5 text-slate-600">
                        {m.description}
                      </p>
                    ) : null}
                  </div>
                </div>
              </label>
            ))}
          </fieldset>
        )}

        {isSelectedFamilyProgram ? (
          <div className="space-y-3 rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4">
            <div className="flex items-center gap-2 text-sm font-bold text-emerald-950">
              <Users className="h-4 w-4" aria-hidden="true" />
              <span>مشخصات پرونده خانوادگی</span>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <label className="flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border border-emerald-300 bg-white px-3 text-sm">
                <input
                  type="radio"
                  name="familyRole"
                  checked={familyRole === 'PARENT'}
                  onChange={() => setFamilyRole('PARENT')}
                  className="accent-emerald-800"
                />
                <span>والد (مادر / پدر)</span>
              </label>
              <label className="flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border border-emerald-300 bg-white px-3 text-sm">
                <input
                  type="radio"
                  name="familyRole"
                  checked={familyRole === 'CHILD'}
                  onChange={() => setFamilyRole('CHILD')}
                  className="accent-emerald-800"
                />
                <span>فرزند</span>
              </label>
            </div>
            {familyRole === 'CHILD' && !linkedFamilyGroupId ? (
              <div>
                <label htmlFor="pNidOpt" className="mb-1 block text-xs font-medium text-emerald-950">
                  کد ملی والد (اگر قبلاً ثبت‌نام شده برای اتصال خودکار بنویسید)
                </label>
                <input
                  id="pNidOpt"
                  type="text"
                  inputMode="numeric"
                  maxLength={10}
                  dir="ltr"
                  value={parentNationalCode}
                  onChange={(e) => setParentNationalCode(e.target.value)}
                  className="min-h-11 w-full rounded-xl border border-emerald-300 bg-white px-3 text-left text-sm"
                />
              </div>
            ) : null}
          </div>
        ) : null}

        {enablePhoto && list.length > 0 ? (
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
            <label htmlFor="regPhoto" className="mb-1.5 block text-sm font-medium text-slate-800">
              عکس پرسنلی برای کارت اعتکاف (اختیاری)
            </label>
            <input
              id="regPhoto"
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={(e) => setPhotoFile(e.target.files?.[0] || null)}
              className="block w-full text-xs text-slate-600 file:ml-3 file:rounded-lg file:border-0 file:bg-emerald-800 file:px-3 file:py-2 file:font-semibold file:text-white"
            />
          </div>
        ) : null}
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <PublicHeader />
      <main className="mx-auto max-w-3xl px-4 py-8">
        <div className="mb-6">
          <h1 className="text-2xl font-extrabold text-slate-900">
            ثبت‌نام مسجد {cycleTitle ? `— ${cycleTitle}` : ''}
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            مساجد مجاز بر اساس اطلاعات حساب کاربری شما نمایش داده می‌شوند.
          </p>
        </div>

        {loadingInit ? (
          <div className="flex items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-white p-12 text-slate-500">
            <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
            <span>در حال آماده‌سازی فهرست مساجد...</span>
          </div>
        ) : windowStatus !== 'OPEN' ? (
          <div className="rounded-2xl border border-amber-300 bg-amber-50 p-6 text-amber-950">
            <div className="flex items-start gap-3">
              <AlertCircle className="mt-0.5 h-6 w-6 shrink-0 text-amber-700" aria-hidden="true" />
              <div>
                <h2 className="text-base font-bold">ثبت‌نام در حال حاضر بسته است</h2>
                <p className="mt-1 text-sm">{windowMessage}</p>
                <Link
                  href="/account"
                  className="mt-4 inline-flex min-h-11 items-center rounded-xl bg-amber-700 px-4 py-2 text-sm font-semibold text-white hover:bg-amber-800"
                >
                  بازگشت به حساب کاربری
                </Link>
              </div>
            </div>
          </div>
        ) : successData ? (
          <div className="space-y-6 rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-xs">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-100 text-emerald-800">
              <CheckCircle2 className="h-9 w-9" aria-hidden="true" />
            </div>
            <h2 className="text-xl font-extrabold text-slate-900">
              درخواست شما با موفقیت ثبت شد
            </h2>
            <p className="mx-auto max-w-md text-sm leading-7 text-slate-600">
              ثبت‌نام <strong>{successData.registration.firstName} {successData.registration.lastName}</strong> در{' '}
              <strong>{successData.mosqueName}</strong> ثبت شد و هم‌اکنون منتظر بررسی مدیر مسجد است.
              نتیجه تأیید و کارت دیجیتال اعتکاف از طریق پیامک و همین‌طور در حساب کاربری شما اعلام می‌شود.
            </p>

            <div className="flex flex-wrap justify-center gap-3 pt-2">
              <Link
                href="/account"
                className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-emerald-800 px-5 text-sm font-bold text-white hover:bg-emerald-900"
              >
                <UserCheck className="h-4 w-4" aria-hidden="true" />
                <span>مشاهده وضعیت در حساب کاربری</span>
              </Link>
              {successData.registration.familyGroupId ? (
                <button
                  type="button"
                  onClick={startLinkedCompanion}
                  className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-amber-600 px-5 text-sm font-bold text-white hover:bg-amber-700"
                >
                  <Users className="h-4 w-4" aria-hidden="true" />
                  <span>ثبت‌نام فرزند یا والد همراه</span>
                </button>
              ) : null}
              <Link
                href="/"
                className="inline-flex min-h-11 items-center rounded-xl border border-slate-300 bg-white px-5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                صفحه اصلی
              </Link>
            </div>
          </div>
        ) : member ? (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
              <div className="space-y-0.5 text-sm">
                <p className="font-bold text-slate-900">
                  {member.firstName} {member.lastName}
                </p>
                <p className="text-xs text-slate-600">
                  کد ملی: <span dir="ltr">{toPersianDigits(member.nationalCode)}</span> •{' '}
                  {member.phaseName || 'پردیس'} •{' '}
                  <span dir="ltr">{toPersianDigits(member.mobile)}</span>
                </p>
              </div>
              <Link
                href="/account"
                className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-50"
              >
                ویرایش مشخصات در حساب کاربری
              </Link>
            </div>

            <div className="grid grid-cols-2 gap-2 rounded-2xl border border-slate-200 bg-white p-1.5 shadow-xs">
              <button
                type="button"
                onClick={() => switchMode('SELF')}
                className={`min-h-11 rounded-xl px-4 text-sm font-bold transition ${
                  mode === 'SELF'
                    ? 'bg-emerald-800 text-white'
                    : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                ثبت‌نام برای خودم
              </button>
              <button
                type="button"
                onClick={() => switchMode('COMPANION')}
                className={`inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl px-4 text-sm font-bold transition ${
                  mode === 'COMPANION'
                    ? 'bg-emerald-800 text-white'
                    : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                <UserPlus className="h-4 w-4" aria-hidden="true" />
                <span>ثبت‌نام همراه خانوادگی</span>
              </button>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-7">
              {errorMsg ? (
                <div
                  role="alert"
                  className="mb-5 flex items-start gap-2 rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-900"
                >
                  <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-700" aria-hidden="true" />
                  <span>{errorMsg}</span>
                </div>
              ) : null}

              {mode === 'SELF' ? (
                <form onSubmit={handleSelfSubmit} className="space-y-6">
                  {renderMosqueList(selfMosques, selfAge)}

                  {selfMosques.length > 0 ? (
                    <button
                      type="submit"
                      disabled={submitting || !selectedMosqueId}
                      className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-emerald-800 px-6 text-base font-bold text-white hover:bg-emerald-900 disabled:opacity-50"
                    >
                      {submitting ? (
                        <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
                      ) : (
                        <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
                      )}
                      <span>تأیید و ثبت‌نام در مسجد انتخابی</span>
                    </button>
                  ) : null}
                </form>
              ) : companionStep === 1 ? (
                <form onSubmit={handleCompanionFindMosques} className="space-y-4">
                  <p className="text-sm text-slate-600">
                    مشخصات فرزند یا عضو خانواده را بنویسید تا مساجد مناسب شرایط او نمایش داده شود.
                  </p>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label htmlFor="cFirst" className="mb-1 block text-sm font-medium">
                        نام همراه <span className="text-red-600">*</span>
                      </label>
                      <input
                        id="cFirst"
                        required
                        value={cFirstName}
                        onChange={(e) => setCFirstName(e.target.value)}
                        className="min-h-12 w-full rounded-xl border border-slate-300 px-3.5 text-base"
                      />
                    </div>
                    <div>
                      <label htmlFor="cLast" className="mb-1 block text-sm font-medium">
                        نام خانوادگی همراه <span className="text-red-600">*</span>
                      </label>
                      <input
                        id="cLast"
                        required
                        value={cLastName}
                        onChange={(e) => setCLastName(e.target.value)}
                        className="min-h-12 w-full rounded-xl border border-slate-300 px-3.5 text-base"
                      />
                    </div>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label htmlFor="cNid" className="mb-1 block text-sm font-medium">
                        کد ملی همراه <span className="text-red-600">*</span>
                      </label>
                      <input
                        id="cNid"
                        required
                        inputMode="numeric"
                        maxLength={10}
                        dir="ltr"
                        value={cNationalCode}
                        onChange={(e) => setCNationalCode(e.target.value)}
                        className="min-h-12 w-full rounded-xl border border-slate-300 px-3.5 text-left text-base"
                      />
                    </div>
                    <div>
                      <label htmlFor="cMob" className="mb-1 block text-sm font-medium">
                        شماره همراه (یا سرپرست) <span className="text-red-600">*</span>
                      </label>
                      <input
                        id="cMob"
                        required
                        type="tel"
                        inputMode="tel"
                        maxLength={11}
                        dir="ltr"
                        value={cMobile}
                        onChange={(e) => setCMobile(e.target.value)}
                        className="min-h-12 w-full rounded-xl border border-slate-300 px-3.5 text-left text-base"
                      />
                    </div>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <span className="mb-1 block text-sm font-medium">
                        جنسیت همراه <span className="text-red-600">*</span>
                      </span>
                      <div className="grid grid-cols-2 gap-2">
                        <label className="flex min-h-12 cursor-pointer items-center gap-2 rounded-xl border border-slate-300 px-3 text-sm has-[:checked]:border-emerald-800 has-[:checked]:bg-emerald-50">
                          <input
                            type="radio"
                            name="cGender"
                            checked={cGender === 'MALE'}
                            onChange={() => setCGender('MALE')}
                            className="accent-emerald-800"
                          />
                          <span>آقا / پسر</span>
                        </label>
                        <label className="flex min-h-12 cursor-pointer items-center gap-2 rounded-xl border border-slate-300 px-3 text-sm has-[:checked]:border-emerald-800 has-[:checked]:bg-emerald-50">
                          <input
                            type="radio"
                            name="cGender"
                            checked={cGender === 'FEMALE'}
                            onChange={() => setCGender('FEMALE')}
                            className="accent-emerald-800"
                          />
                          <span>خانم / دختر</span>
                        </label>
                      </div>
                    </div>

                    <div>
                      <label htmlFor="cPhase" className="mb-1 block text-sm font-medium">
                        فاز محل سکونت <span className="text-red-600">*</span>
                      </label>
                      <select
                        id="cPhase"
                        required
                        value={cPhaseId}
                        onChange={(e) => setCPhaseId(e.target.value)}
                        className="min-h-12 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm"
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
                    <span className="mb-1 block text-sm font-medium">تاریخ تولد همراه</span>
                    <div className="grid grid-cols-3 gap-2">
                      <select
                        value={cBirthDay}
                        onChange={(e) => setCBirthDay(e.target.value)}
                        className="min-h-12 rounded-xl border border-slate-300 bg-white px-2 text-sm"
                      >
                        {days.map((d) => (
                          <option key={d} value={d}>
                            {toPersianDigits(d)}
                          </option>
                        ))}
                      </select>
                      <select
                        value={cBirthMonth}
                        onChange={(e) => setCBirthMonth(e.target.value)}
                        className="min-h-12 rounded-xl border border-slate-300 bg-white px-2 text-sm"
                      >
                        {months.map((m) => (
                          <option key={m.value} value={m.value}>
                            {m.label}
                          </option>
                        ))}
                      </select>
                      <select
                        value={cBirthYear}
                        onChange={(e) => setCBirthYear(e.target.value)}
                        className="min-h-12 rounded-xl border border-slate-300 bg-white px-2 text-sm"
                      >
                        {years.map((y) => (
                          <option key={y} value={y}>
                            {toPersianDigits(y)}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-emerald-800 px-5 text-base font-bold text-white hover:bg-emerald-900 disabled:opacity-60"
                  >
                    {submitting ? <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" /> : null}
                    <span>نمایش مساجد متناسب با همراه</span>
                  </button>
                </form>
              ) : (
                <form onSubmit={handleCompanionSubmit} className="space-y-5">
                  <div className="flex items-center justify-between text-sm">
                    <span className="font-bold text-slate-900">
                      انتخاب مسجد برای {cFirstName} {cLastName}
                    </span>
                    <button
                      type="button"
                      onClick={() => setCompanionStep(1)}
                      className="text-xs font-semibold text-emerald-800 hover:underline"
                    >
                      بازگشت به مشخصات همراه
                    </button>
                  </div>

                  {cRequiresParentMobile ? (
                    <div>
                      <label htmlFor="cParentMob" className="mb-1 block text-sm font-medium">
                        شماره تماس ولی (ضروری برای زیر ۱۸ سال) <span className="text-red-600">*</span>
                      </label>
                      <input
                        id="cParentMob"
                        required
                        type="tel"
                        inputMode="tel"
                        maxLength={11}
                        dir="ltr"
                        value={cParentMobile}
                        onChange={(e) => setCParentMobile(e.target.value)}
                        className="min-h-12 w-full rounded-xl border border-slate-300 px-3.5 text-left text-base"
                      />
                    </div>
                  ) : null}

                  {renderMosqueList(companionMosques, cComputedAge)}

                  {companionMosques.length > 0 ? (
                    <button
                      type="submit"
                      disabled={submitting || !selectedMosqueId}
                      className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-emerald-800 px-5 text-base font-bold text-white hover:bg-emerald-900 disabled:opacity-50"
                    >
                      {submitting ? <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" /> : null}
                      <span>تأیید و ثبت‌نام همراه</span>
                    </button>
                  ) : null}
                </form>
              )}
            </div>
          </div>
        ) : null}
      </main>
    </div>
  );
}
