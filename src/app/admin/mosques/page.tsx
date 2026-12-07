'use client';

import { useEffect, useState } from 'react';
import { Building2, Edit3, Plus, Save, Trash2 } from 'lucide-react';
import { ACCEPTED_GENDER_LABELS, PROGRAM_TYPE_LABELS } from '@/lib/labels';
import { formatToman, toPersianDigits } from '@/lib/jalali';

interface Mosque {
  id: string;
  name: string;
  address: string;
  phone: string | null;
  isActive: boolean;
  admins: Array<{ userId: string; fullName: string }>;
}

interface CycleMosqueItem {
  id: string;
  mosqueId: string;
  mosqueName: string;
  programType: string;
  acceptedGender: string;
  minAge: number;
  maxAge: number;
  capacity: number;
  feeToman: number;
  remainingCapacity: number;
  isActive: boolean;
}

export default function AdminMosquesPage() {
  const [role, setRole] = useState<'SUPER_ADMIN' | 'MOSQUE_ADMIN'>('MOSQUE_ADMIN');
  const [mosques, setMosques] = useState<Mosque[]>([]);
  const [cycles, setCycles] = useState<Array<{ id: string; title: string; isActive: boolean }>>([]);
  const [cycleId, setCycleId] = useState('');
  const [programs, setPrograms] = useState<CycleMosqueItem[]>([]);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  // فرم مسجد جدید
  const [mName, setMName] = useState('');
  const [mAddress, setMAddress] = useState('');
  const [mPhone, setMPhone] = useState('');

  // فرم برنامه جدید در دوره
  const [pMosqueId, setPMosqueId] = useState('');
  const [pType, setPType] = useState('PUBLIC_MEN');
  const [pGender, setPGender] = useState('MALE');
  const [pMinAge, setPMinAge] = useState('12');
  const [pMaxAge, setPMaxAge] = useState('80');
  const [pCap, setPCap] = useState('100');
  const [pFee, setPFee] = useState('900000');
  const [pDesc, setPDesc] = useState('');

  // ویرایش مسجد (سوپر ادمین)
  const [editingMosque, setEditingMosque] = useState<Mosque | null>(null);
  const [eName, setEName] = useState('');
  const [eAddress, setEAddress] = useState('');
  const [ePhone, setEPhone] = useState('');
  const [eActive, setEActive] = useState(true);

  async function loadAll(targetCycleId?: string) {
    const [meRes, mRes, cRes] = await Promise.all([
      fetch('/api/auth/me'),
      fetch('/api/admin/mosques'),
      fetch('/api/admin/cycles'),
    ]);
    const [meJson, mJson, cJson] = await Promise.all([meRes.json(), mRes.json(), cRes.json()]);
    if (meJson.ok) setRole(meJson.data.user.role);
    if (mJson.ok) {
      setMosques(mJson.data.mosques);
      if (!pMosqueId && mJson.data.mosques[0]) setPMosqueId(mJson.data.mosques[0].id);
    }
    const cList = cJson.ok ? cJson.data.cycles : [];
    setCycles(cList);
    const activeId =
      targetCycleId ||
      cycleId ||
      cList.find((c: { isActive: boolean }) => c.isActive)?.id ||
      cList[0]?.id ||
      '';
    if (activeId) {
      setCycleId(activeId);
      const pRes = await fetch(`/api/admin/cycle-mosques?cycleId=${encodeURIComponent(activeId)}`);
      const pJson = await pRes.json();
      if (pJson.ok) setPrograms(pJson.data.items);
    }
  }

  useEffect(() => {
    loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleCreateMosque(e: React.FormEvent) {
    e.preventDefault();
    setMsg('');
    setErr('');
    const res = await fetch('/api/admin/mosques', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: mName, address: mAddress, phone: mPhone || null }),
    });
    const json = await res.json();
    if (!json.ok) {
      setErr(json.error || 'خطا در ثبت مسجد.');
      return;
    }
    setMName('');
    setMAddress('');
    setMPhone('');
    setMsg('مسجد جدید ثبت شد.');
    await loadAll(cycleId);
  }

  async function handleCreateProgram(e: React.FormEvent) {
    e.preventDefault();
    setMsg('');
    setErr('');
    const res = await fetch('/api/admin/cycle-mosques', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        cycleId,
        mosqueId: pMosqueId,
        programType: pType,
        acceptedGender: pGender,
        minAge: Number(pMinAge),
        maxAge: Number(pMaxAge),
        capacity: Number(pCap),
        feeToman: Number(pFee),
        description: pDesc || null,
      }),
    });
    const json = await res.json();
    if (!json.ok) {
      setErr(json.error || 'خطا در ثبت برنامه.');
      return;
    }
    setPDesc('');
    setMsg('برنامه مسجد در دوره انتخابی اضافه شد.');
    await loadAll(cycleId);
  }

  async function quickUpdateCapacityFee(item: CycleMosqueItem, capacity: number, feeToman: number) {
    setMsg('');
    setErr('');
    const res = await fetch(`/api/admin/cycle-mosques/${item.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ capacity, feeToman }),
    });
    const json = await res.json();
    if (!json.ok) {
      setErr(json.error || 'به‌روزرسانی انجام نشد.');
      return;
    }
    setMsg('ظرفیت و هزینه به‌روزرسانی شد.');
    await loadAll(cycleId);
  }

  function openEditMosque(m: Mosque) {
    setEditingMosque(m);
    setEName(m.name);
    setEAddress(m.address);
    setEPhone(m.phone || '');
    setEActive(m.isActive);
  }

  async function handleSaveMosque(e: React.FormEvent) {
    e.preventDefault();
    if (!editingMosque) return;
    setMsg('');
    setErr('');
    const res = await fetch(`/api/admin/mosques/${editingMosque.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: eName,
        address: eAddress,
        phone: ePhone || null,
        isActive: eActive,
      }),
    });
    const json = await res.json();
    if (!json.ok) {
      setErr(json.error || 'خطا در ویرایش مسجد.');
      return;
    }
    setEditingMosque(null);
    setMsg('اطلاعات مسجد ویرایش شد.');
    await loadAll(cycleId);
  }

  async function handleDeleteMosque(m: Mosque) {
    if (!window.confirm(`آیا از حذف «${m.name}» اطمینان دارید؟`)) return;
    setMsg('');
    setErr('');
    const res = await fetch(`/api/admin/mosques/${m.id}`, { method: 'DELETE' });
    const json = await res.json();
    if (!json.ok) {
      setErr(json.error || 'حذف مسجد انجام نشد.');
      return;
    }
    setMsg(`مسجد «${m.name}» حذف شد.`);
    await loadAll(cycleId);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">مساجد و تنظیمات دوره</h1>
          <p className="mt-1 text-sm text-slate-600">
            مدیریت اطلاعات مساجد، نوع برنامه اعتکاف، محدوده سنی، ظرفیت و هزینه
          </p>
        </div>

        <select
          aria-label="دوره"
          value={cycleId}
          onChange={(e) => loadAll(e.target.value)}
          className="min-h-11 rounded-xl border border-slate-300 bg-white px-3 text-sm font-medium"
        >
          {cycles.map((c) => (
            <option key={c.id} value={c.id}>
              {c.title}
            </option>
          ))}
        </select>
      </div>

      {msg ? (
        <div className="rounded-xl border border-emerald-300 bg-emerald-50 p-3 text-sm text-emerald-950">
          {msg}
        </div>
      ) : null}
      {err ? (
        <div className="rounded-xl border border-red-300 bg-red-50 p-3 text-sm text-red-900">
          {err}
        </div>
      ) : null}

      {role === 'SUPER_ADMIN' ? (
        <div className="grid gap-6 lg:grid-cols-2">
          <section className="rounded-2xl border border-slate-200 bg-white p-5">
            <h2 className="mb-4 flex items-center gap-2 text-base font-bold">
              <Building2 className="h-5 w-5 text-emerald-800" aria-hidden="true" />
              <span>افزودن مسجد جدید</span>
            </h2>
            <form onSubmit={handleCreateMosque} className="space-y-3">
              <input
                required
                placeholder="نام مسجد"
                value={mName}
                onChange={(e) => setMName(e.target.value)}
                className="min-h-11 w-full rounded-xl border border-slate-300 px-3 text-sm"
              />
              <input
                required
                placeholder="نشانی کامل مسجد"
                value={mAddress}
                onChange={(e) => setMAddress(e.target.value)}
                className="min-h-11 w-full rounded-xl border border-slate-300 px-3 text-sm"
              />
              <input
                placeholder="شماره تماس (اختیاری)"
                dir="ltr"
                value={mPhone}
                onChange={(e) => setMPhone(e.target.value)}
                className="min-h-11 w-full rounded-xl border border-slate-300 px-3 text-left text-sm"
              />
              <button
                type="submit"
                className="inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-emerald-800 px-4 text-sm font-bold text-white hover:bg-emerald-900"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>ثبت مسجد</span>
              </button>
            </form>
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-5">
            <h2 className="mb-4 text-base font-bold">افزودن برنامه به مسجد در دوره انتخابی</h2>
            <form onSubmit={handleCreateProgram} className="grid gap-3 sm:grid-cols-2">
              <select
                value={pMosqueId}
                onChange={(e) => setPMosqueId(e.target.value)}
                className="min-h-11 rounded-xl border border-slate-300 bg-white px-3 text-sm sm:col-span-2"
              >
                {mosques.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
              </select>
              <select
                value={pType}
                onChange={(e) => setPType(e.target.value)}
                className="min-h-11 rounded-xl border border-slate-300 bg-white px-3 text-sm"
              >
                {Object.entries(PROGRAM_TYPE_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
              <select
                value={pGender}
                onChange={(e) => setPGender(e.target.value)}
                className="min-h-11 rounded-xl border border-slate-300 bg-white px-3 text-sm"
              >
                {Object.entries(ACCEPTED_GENDER_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
              <input
                type="number"
                placeholder="حداقل سن"
                value={pMinAge}
                onChange={(e) => setPMinAge(e.target.value)}
                className="min-h-11 rounded-xl border border-slate-300 px-3 text-sm"
              />
              <input
                type="number"
                placeholder="حداکثر سن"
                value={pMaxAge}
                onChange={(e) => setPMaxAge(e.target.value)}
                className="min-h-11 rounded-xl border border-slate-300 px-3 text-sm"
              />
              <input
                type="number"
                placeholder="ظرفیت (نفر)"
                value={pCap}
                onChange={(e) => setPCap(e.target.value)}
                className="min-h-11 rounded-xl border border-slate-300 px-3 text-sm"
              />
              <input
                type="number"
                placeholder="هزینه (تومان)"
                value={pFee}
                onChange={(e) => setPFee(e.target.value)}
                className="min-h-11 rounded-xl border border-slate-300 px-3 text-sm"
              />
              <input
                placeholder="توضیحات اختصاصی (اختیاری)"
                value={pDesc}
                onChange={(e) => setPDesc(e.target.value)}
                className="min-h-11 rounded-xl border border-slate-300 px-3 text-sm sm:col-span-2"
              />
              <button
                type="submit"
                className="min-h-11 rounded-xl bg-emerald-800 px-4 text-sm font-bold text-white hover:bg-emerald-900 sm:col-span-2"
              >
                ثبت برنامه در دوره
              </button>
            </form>
          </section>
        </div>
      ) : null}

      <section className="rounded-2xl border border-slate-200 bg-white p-5">
        <h2 className="mb-4 text-base font-bold text-slate-900">برنامه‌های فعال در این دوره</h2>
        <div className="space-y-3">
          {programs.map((p) => (
            <ProgramRowEditor
              key={p.id}
              item={p}
              canEdit={role === 'SUPER_ADMIN'}
              onSave={quickUpdateCapacityFee}
            />
          ))}
        </div>
      </section>

      {role === 'SUPER_ADMIN' ? (
        <section className="rounded-2xl border border-slate-200 bg-white p-5">
          <h2 className="mb-4 text-base font-bold text-slate-900">
            فهرست مساجد شهرستان ({toPersianDigits(mosques.length)})
          </h2>
          <div className="space-y-2.5">
            {mosques.map((m) => (
              <div
                key={m.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 p-3.5"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <p className="font-bold text-slate-900">{m.name}</p>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                        m.isActive
                          ? 'bg-emerald-100 text-emerald-900'
                          : 'bg-slate-200 text-slate-600'
                      }`}
                    >
                      {m.isActive ? 'فعال' : 'غیرفعال'}
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs text-slate-600">
                    {m.address} {m.phone ? `• تلفن: ${toPersianDigits(m.phone)}` : ''}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => openEditMosque(m)}
                    className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-slate-300 px-3 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                  >
                    <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>ویرایش</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteMosque(m)}
                    className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-3 text-xs font-semibold text-red-800 hover:bg-red-100"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>حذف</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      ) : null}

      {editingMosque ? (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
        >
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <h2 className="text-lg font-bold text-slate-900">ویرایش مشخصات مسجد</h2>
            <form onSubmit={handleSaveMosque} className="mt-4 space-y-3">
              <div>
                <label className="mb-1 block text-xs font-medium">نام مسجد</label>
                <input
                  required
                  value={eName}
                  onChange={(e) => setEName(e.target.value)}
                  className="min-h-11 w-full rounded-xl border border-slate-300 px-3 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">نشانی کامل</label>
                <input
                  required
                  value={eAddress}
                  onChange={(e) => setEAddress(e.target.value)}
                  className="min-h-11 w-full rounded-xl border border-slate-300 px-3 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">شماره تماس</label>
                <input
                  dir="ltr"
                  value={ePhone}
                  onChange={(e) => setEPhone(e.target.value)}
                  className="min-h-11 w-full rounded-xl border border-slate-300 px-3 text-left text-sm"
                />
              </div>
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={eActive}
                  onChange={(e) => setEActive(e.target.checked)}
                  className="h-4 w-4 accent-emerald-800"
                />
                <span>مسجد فعال باشد</span>
              </label>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingMosque(null)}
                  className="min-h-10 rounded-xl border border-slate-300 px-4 text-xs font-semibold text-slate-700"
                >
                  انصراف
                </button>
                <button
                  type="submit"
                  className="min-h-10 rounded-xl bg-emerald-800 px-5 text-xs font-bold text-white hover:bg-emerald-900"
                >
                  ذخیره تغییرات
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function ProgramRowEditor({
  item,
  canEdit,
  onSave,
}: {
  item: CycleMosqueItem;
  canEdit: boolean;
  onSave: (item: CycleMosqueItem, capacity: number, feeToman: number) => Promise<void>;
}) {
  const [cap, setCap] = useState(String(item.capacity));
  const [fee, setFee] = useState(String(item.feeToman));

  return (
    <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 p-4">
      <div className="space-y-1">
        <p className="font-bold text-slate-900">{item.mosqueName}</p>
        <p className="text-xs text-slate-600">
          {PROGRAM_TYPE_LABELS[item.programType]} • {ACCEPTED_GENDER_LABELS[item.acceptedGender]} •
          سن {toPersianDigits(item.minAge)} تا {toPersianDigits(item.maxAge)} سال
        </p>
        <p className="text-xs font-semibold text-emerald-800">
          ظرفیت باقی‌مانده: {toPersianDigits(item.remainingCapacity)} از {toPersianDigits(item.capacity)} |{' '}
          {formatToman(item.feeToman)}
        </p>
      </div>

      {canEdit ? (
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <label className="flex items-center gap-1">
            <span>ظرفیت:</span>
            <input
              type="number"
              value={cap}
              onChange={(e) => setCap(e.target.value)}
              className="min-h-10 w-20 rounded-lg border border-slate-300 px-2"
            />
          </label>
          <label className="flex items-center gap-1">
            <span>هزینه:</span>
            <input
              type="number"
              value={fee}
              onChange={(e) => setFee(e.target.value)}
              className="min-h-10 w-28 rounded-lg border border-slate-300 px-2"
            />
          </label>
          <button
            type="button"
            onClick={() => onSave(item, Number(cap), Number(fee))}
            className="inline-flex min-h-10 items-center gap-1 rounded-lg bg-emerald-800 px-3 font-semibold text-white hover:bg-emerald-900"
          >
            <Save className="h-3.5 w-3.5" aria-hidden="true" />
            <span>ذخیره</span>
          </button>
        </div>
      ) : null}
    </div>
  );
}
