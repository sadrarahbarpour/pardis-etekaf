'use client';

import { useEffect, useState } from 'react';
import { Plus, Save } from 'lucide-react';

export default function AdminSettingsPage() {
  const [systemTitle, setSystemTitle] = useState('');
  const [publicBaseUrl, setPublicBaseUrl] = useState('');
  const [capacityMode, setCapacityMode] = useState<'RESERVED_ON_SUBMIT' | 'APPROVED_ONLY'>(
    'RESERVED_ON_SUBMIT'
  );
  const [enableApplicantPhoto, setEnableApplicantPhoto] = useState(false);
  const [certificateRequireAttendance, setCertificateRequireAttendance] = useState(false);
  const [certificateOfficialText, setCertificateOfficialText] = useState('');
  const [paymentCardNumber, setPaymentCardNumber] = useState('');
  const [paymentCardOwner, setPaymentCardOwner] = useState('');
  const [paymentBankName, setPaymentBankName] = useState('');
  const [paymentInstructions, setPaymentInstructions] = useState('');

  const [phases, setPhases] = useState<Array<{ id: string; name: string; isActive: boolean }>>([]);
  const [newPhase, setNewPhase] = useState('');
  const [msg, setMsg] = useState('');

  async function load() {
    const [sRes, pRes] = await Promise.all([
      fetch('/api/admin/settings'),
      fetch('/api/admin/phases'),
    ]);
    const [sJson, pJson] = await Promise.all([sRes.json(), pRes.json()]);
    if (sJson.ok) {
      setSystemTitle(sJson.data.settings.systemTitle);
      setPublicBaseUrl(sJson.data.settings.publicBaseUrl);
      setCapacityMode(sJson.data.settings.capacityMode);
      setEnableApplicantPhoto(sJson.data.settings.enableApplicantPhoto);
      setCertificateRequireAttendance(Boolean(sJson.data.settings.certificateRequireAttendance));
      setCertificateOfficialText(sJson.data.settings.certificateOfficialText || '');
      setPaymentCardNumber(sJson.data.settings.paymentCardNumber || '');
      setPaymentCardOwner(sJson.data.settings.paymentCardOwner || '');
      setPaymentBankName(sJson.data.settings.paymentBankName || '');
      setPaymentInstructions(sJson.data.settings.paymentInstructions || '');
    }
    if (pJson.ok) setPhases(pJson.data.phases);
  }

  useEffect(() => {
    load();
  }, []);

  async function saveSettings(e: React.FormEvent) {
    e.preventDefault();
    setMsg('');
    const res = await fetch('/api/admin/settings', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        systemTitle,
        publicBaseUrl,
        capacityMode,
        enableApplicantPhoto,
        certificateRequireAttendance,
        certificateOfficialText,
        paymentCardNumber,
        paymentCardOwner,
        paymentBankName,
        paymentInstructions,
      }),
    });
    if (res.ok) setMsg('تنظیمات عمومی سامانه ذخیره شد.');
  }

  async function addPhase(e: React.FormEvent) {
    e.preventDefault();
    if (!newPhase.trim()) return;
    const res = await fetch('/api/admin/phases', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: newPhase }),
    });
    if (res.ok) {
      setNewPhase('');
      await load();
    }
  }

  async function togglePhase(id: string, current: boolean) {
    await fetch(`/api/admin/phases/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ isActive: !current }),
    });
    await load();
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900">تنظیمات عمومی و فازهای پردیس</h1>
        <p className="mt-1 text-sm text-slate-600">
          تغییر تنظیمات کلان سامانه بدون نیاز به کدنویسی و مدیریت فهرست فازهای شهرستان
        </p>
      </div>

      {msg ? (
        <div className="rounded-xl border border-emerald-300 bg-emerald-50 p-3 text-sm text-emerald-950">
          {msg}
        </div>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-2">
        <form
          onSubmit={saveSettings}
          className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5"
        >
          <h2 className="text-base font-bold">تنظیمات عمومی</h2>
          <div>
            <label className="mb-1 block text-xs font-medium">عنوان رسمی سامانه</label>
            <input
              value={systemTitle}
              onChange={(e) => setSystemTitle(e.target.value)}
              className="min-h-11 w-full rounded-xl border border-slate-300 px-3 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium">نشانی عمومی (برای تولید QR Code)</label>
            <input
              dir="ltr"
              value={publicBaseUrl}
              onChange={(e) => setPublicBaseUrl(e.target.value)}
              className="min-h-11 w-full rounded-xl border border-slate-300 px-3 text-left text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium">نحوه محاسبه ظرفیت مساجد</label>
            <select
              value={capacityMode}
              onChange={(e) =>
                setCapacityMode(e.target.value as 'RESERVED_ON_SUBMIT' | 'APPROVED_ONLY')
              }
              className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm"
            >
              <option value="RESERVED_ON_SUBMIT">
                رزرو با ثبت درخواست (تأییدشده + در انتظار تأیید)
              </option>
              <option value="APPROVED_ONLY">فقط ثبت‌نام‌های تأییدشده</option>
            </select>
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={enableApplicantPhoto}
              onChange={(e) => setEnableApplicantPhoto(e.target.checked)}
              className="h-4 w-4 accent-emerald-800"
            />
            <span>فعال بودن دریافت عکس پرسنلی از معتکفین هنگام ثبت‌نام</span>
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={certificateRequireAttendance}
              onChange={(e) => setCertificateRequireAttendance(e.target.checked)}
              className="h-4 w-4 accent-emerald-800"
            />
            <span>الزام تأیید حضور واقعی معتکف پیش از صدور گواهی مدرسه</span>
          </label>
          <div>
            <label className="mb-1 block text-xs font-medium">متن رسمی گواهی حضور مدارس</label>
            <textarea
              rows={3}
              value={certificateOfficialText}
              onChange={(e) => setCertificateOfficialText(e.target.value)}
              className="w-full rounded-xl border border-slate-300 p-3 text-xs leading-6"
            />
          </div>

          <div className="space-y-3 rounded-xl border border-amber-200 bg-amber-50/50 p-4">
            <h3 className="text-sm font-bold text-slate-900">تنظیمات پرداخت و شماره کارت</h3>
            <div>
              <label className="mb-1 block text-xs font-medium">
                شماره کارت ۱۶ رقمی (جهت پرداخت کارت‌به‌کارت)
              </label>
              <input
                dir="ltr"
                placeholder="6037-9975-0000-0000"
                value={paymentCardNumber}
                onChange={(e) => setPaymentCardNumber(e.target.value)}
                className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-left font-mono text-sm"
              />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium">نام صاحب کارت</label>
                <input
                  placeholder="ستاد اعتکاف شهرستان پردیس"
                  value={paymentCardOwner}
                  onChange={(e) => setPaymentCardOwner(e.target.value)}
                  className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">نام بانک</label>
                <input
                  placeholder="بانک ملی"
                  value={paymentBankName}
                  onChange={(e) => setPaymentBankName(e.target.value)}
                  className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm"
                />
              </div>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">
                توضیحات راهنمای پرداخت برای معتکفین
              </label>
              <textarea
                rows={2}
                value={paymentInstructions}
                onChange={(e) => setPaymentInstructions(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white p-3 text-xs leading-6"
              />
            </div>
          </div>
          <button
            type="submit"
            className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-emerald-800 px-5 text-sm font-bold text-white hover:bg-emerald-900"
          >
            <Save className="h-4 w-4" aria-hidden="true" />
            <span>ذخیره تنظیمات</span>
          </button>
        </form>

        <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5">
          <h2 className="text-base font-bold">مدیریت فازهای شهرستان پردیس</h2>
          <form onSubmit={addPhase} className="flex gap-2">
            <input
              placeholder="عنوان فاز جدید (مثلاً فاز ۱۲ پردیس)"
              value={newPhase}
              onChange={(e) => setNewPhase(e.target.value)}
              className="min-h-11 flex-1 rounded-xl border border-slate-300 px-3 text-sm"
            />
            <button
              type="submit"
              className="inline-flex min-h-11 items-center gap-1 rounded-xl bg-emerald-800 px-4 text-sm font-bold text-white"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>افزودن</span>
            </button>
          </form>

          <div className="max-h-72 space-y-2 overflow-y-auto">
            {phases.map((p) => (
              <div
                key={p.id}
                className="flex items-center justify-between rounded-xl border border-slate-200 px-3 py-2 text-sm"
              >
                <span>{p.name}</span>
                <button
                  type="button"
                  onClick={() => togglePhase(p.id, p.isActive)}
                  className={`min-h-8 rounded-lg px-2.5 text-xs font-semibold ${
                    p.isActive ? 'bg-emerald-100 text-emerald-900' : 'bg-slate-200 text-slate-600'
                  }`}
                >
                  {p.isActive ? 'فعال' : 'غیرفعال'}
                </button>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
