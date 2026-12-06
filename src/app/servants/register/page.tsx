'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { AlertCircle, CheckCircle2, HandHeart, Loader2 } from 'lucide-react';
import { PublicHeader } from '@/components/PublicHeader';

export default function ServantRegisterPage() {
  const [mosques, setMosques] = useState<Array<{ id: string; name: string; address: string }>>([]);
  const [suggestedRoles, setSuggestedRoles] = useState<string[]>([]);
  const [cycleTitle, setCycleTitle] = useState('');
  const [loadingInit, setLoadingInit] = useState(true);

  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [nationalCode, setNationalCode] = useState('');
  const [gender, setGender] = useState<'MALE' | 'FEMALE'>('MALE');
  const [mobile, setMobile] = useState('');
  const [mosqueId, setMosqueId] = useState('');
  const [roleTitle, setRoleTitle] = useState('انتظامات و پذیرش');
  const [notes, setNotes] = useState('');
  const [photo, setPhoto] = useState<File | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [success, setSuccess] = useState<{ mosqueName: string } | null>(null);

  useEffect(() => {
    fetch('/api/public/servants/mosques')
      .then((r) => r.json())
      .then((j) => {
        if (j.ok) {
          setMosques(j.data.mosques || []);
          setSuggestedRoles(j.data.suggestedRoles || []);
          setCycleTitle(j.data.cycle?.title || '');
          if (j.data.mosques?.[0]) setMosqueId(j.data.mosques[0].id);
        }
      })
      .finally(() => setLoadingInit(false));
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg('');
    setSubmitting(true);
    try {
      const fd = new FormData();
      fd.append('firstName', firstName);
      fd.append('lastName', lastName);
      fd.append('nationalCode', nationalCode);
      fd.append('gender', gender);
      fd.append('mobile', mobile);
      fd.append('mosqueId', mosqueId);
      fd.append('roleTitle', roleTitle);
      if (notes.trim()) fd.append('notes', notes);
      if (photo) fd.append('photo', photo);

      const res = await fetch('/api/public/servants/register', { method: 'POST', body: fd });
      const json = await res.json();
      if (!json.ok) {
        setErrorMsg(json.error || 'خطا در ثبت درخواست خادم.');
        return;
      }
      setSuccess({
        mosqueName: json.data.mosqueName,
      });
    } catch {
      setErrorMsg('خطا در برقراری ارتباط با سرور.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <PublicHeader />
      <main className="mx-auto max-w-2xl px-4 py-8">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-900 text-white">
              <HandHeart className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <h1 className="text-xl font-extrabold text-slate-900">
                ثبت‌نام خادمین اعتکاف {cycleTitle ? `(${cycleTitle})` : ''}
              </h1>
              <p className="text-xs text-slate-600">
                ثبت مشخصات عوامل اجرایی، فرهنگی، انتظامات و تدارکات مساجد شهرستان پردیس
              </p>
            </div>
          </div>

          {loadingInit ? (
            <div className="flex items-center justify-center gap-2 py-10 text-sm text-slate-500">
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              <span>در حال بارگذاری اطلاعات...</span>
            </div>
          ) : success ? (
            <div className="mt-6 space-y-4 text-center">
              <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-700" aria-hidden="true" />
              <h2 className="text-lg font-bold text-slate-900">
                درخواست خادمی شما با موفقیت ثبت شد
              </h2>
              <p className="mx-auto max-w-md text-sm leading-6 text-slate-600">
                درخواست شما برای همکاری در <strong>{success.mosqueName}</strong> ثبت شد. پس از
                بررسی مدیر مسجد، نتیجه و لینک کارت خادمی برایتان پیامک شده و در حساب کاربری هم قابل
                مشاهده است.
              </p>
              <div className="flex flex-wrap justify-center gap-3 pt-2">
                <Link
                  href="/account"
                  className="inline-flex min-h-11 items-center rounded-xl bg-blue-900 px-5 text-sm font-bold text-white hover:bg-blue-950"
                >
                  مشاهده وضعیت در حساب کاربری
                </Link>
                <Link
                  href="/"
                  className="inline-flex min-h-11 items-center rounded-xl border border-slate-300 bg-white px-5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                >
                  بازگشت به صفحه اصلی
                </Link>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              {errorMsg ? (
                <div
                  role="alert"
                  className="flex items-center gap-2 rounded-xl border border-red-300 bg-red-50 p-3 text-sm text-red-900"
                >
                  <AlertCircle className="h-4 w-4 shrink-0 text-red-700" aria-hidden="true" />
                  <span>{errorMsg}</span>
                </div>
              ) : null}

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="sFirst" className="mb-1 block text-sm font-medium">
                    نام <span className="text-red-600">*</span>
                  </label>
                  <input
                    id="sFirst"
                    required
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value)}
                    className="min-h-12 w-full rounded-xl border border-slate-300 px-3.5 text-base"
                  />
                </div>
                <div>
                  <label htmlFor="sLast" className="mb-1 block text-sm font-medium">
                    نام خانوادگی <span className="text-red-600">*</span>
                  </label>
                  <input
                    id="sLast"
                    required
                    value={lastName}
                    onChange={(e) => setLastName(e.target.value)}
                    className="min-h-12 w-full rounded-xl border border-slate-300 px-3.5 text-base"
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="sNid" className="mb-1 block text-sm font-medium">
                    کد ملی (۱۰ رقم) <span className="text-red-600">*</span>
                  </label>
                  <input
                    id="sNid"
                    required
                    inputMode="numeric"
                    maxLength={10}
                    dir="ltr"
                    value={nationalCode}
                    onChange={(e) => setNationalCode(e.target.value)}
                    className="min-h-12 w-full rounded-xl border border-slate-300 px-3.5 text-left text-base"
                  />
                </div>
                <div>
                  <label htmlFor="sMob" className="mb-1 block text-sm font-medium">
                    شماره همراه <span className="text-red-600">*</span>
                  </label>
                  <input
                    id="sMob"
                    required
                    type="tel"
                    inputMode="tel"
                    maxLength={11}
                    dir="ltr"
                    value={mobile}
                    onChange={(e) => setMobile(e.target.value)}
                    className="min-h-12 w-full rounded-xl border border-slate-300 px-3.5 text-left text-base"
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="sGender" className="mb-1 block text-sm font-medium">
                    جنسیت <span className="text-red-600">*</span>
                  </label>
                  <select
                    id="sGender"
                    value={gender}
                    onChange={(e) => setGender(e.target.value as 'MALE' | 'FEMALE')}
                    className="min-h-12 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-base"
                  >
                    <option value="MALE">برادر</option>
                    <option value="FEMALE">خواهر</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="sMosque" className="mb-1 block text-sm font-medium">
                    مسجد محل خدمت <span className="text-red-600">*</span>
                  </label>
                  <select
                    id="sMosque"
                    required
                    value={mosqueId}
                    onChange={(e) => setMosqueId(e.target.value)}
                    className="min-h-12 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-base"
                  >
                    {mosques.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor="sRole" className="mb-1 block text-sm font-medium">
                  مسئولیت یا بخش خدمت <span className="text-red-600">*</span>
                </label>
                <input
                  id="sRole"
                  list="servant-roles"
                  required
                  value={roleTitle}
                  onChange={(e) => setRoleTitle(e.target.value)}
                  className="min-h-12 w-full rounded-xl border border-slate-300 px-3.5 text-base"
                />
                <datalist id="servant-roles">
                  {suggestedRoles.map((r) => (
                    <option key={r} value={r} />
                  ))}
                </datalist>
              </div>

              <div>
                <label htmlFor="sPhoto" className="mb-1 block text-sm font-medium">
                  عکس پرسنلی خادم (اختیاری - برای چاپ روی کارت)
                </label>
                <input
                  id="sPhoto"
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={(e) => setPhoto(e.target.files?.[0] || null)}
                  className="block w-full rounded-xl border border-slate-300 p-2.5 text-sm"
                />
              </div>

              <div>
                <label htmlFor="sNotes" className="mb-1 block text-sm font-medium">
                  توضیحات و سابقه همکاری (اختیاری)
                </label>
                <textarea
                  id="sNotes"
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 p-3 text-sm"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-blue-900 px-5 text-base font-bold text-white hover:bg-blue-950 disabled:opacity-60"
              >
                {submitting ? <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" /> : null}
                <span>ثبت درخواست خادمی</span>
              </button>
            </form>
          )}
        </div>
      </main>
    </div>
  );
}
