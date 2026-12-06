'use client';

import { useEffect, useState } from 'react';
import { Save, Upload } from 'lucide-react';
import { DigitalCardView } from '@/components/DigitalCardView';
import type { CardTemplateConfig } from '@/db/schema';

interface TemplateItem {
  id: string;
  cycleId: string | null;
  mosqueId: string | null;
  cardType: 'MOTAKAF' | 'KHADEM';
  name: string;
  logoPath: string | null;
  backgroundImagePath: string | null;
  config: CardTemplateConfig;
}

export default function CardTemplatesPage() {
  const [templates, setTemplates] = useState<TemplateItem[]>([]);
  const [mosques, setMosques] = useState<Array<{ id: string; name: string }>>([]);
  const [cycles, setCycles] = useState<Array<{ id: string; title: string }>>([]);

  const [editingId, setEditingId] = useState<string>('');
  const [cardType, setCardType] = useState<'MOTAKAF' | 'KHADEM'>('MOTAKAF');
  const [name, setName] = useState('قالب جدید مسجد');
  const [mosqueId, setMosqueId] = useState<string>('');
  const [cycleId, setCycleId] = useState<string>('');
  const [logoPath, setLogoPath] = useState<string | null>(null);
  const [bgPath, setBgPath] = useState<string | null>(null);

  const [config, setConfig] = useState<CardTemplateConfig>({
    primaryColor: '#065F46',
    accentColor: '#B45309',
    textColor: '#0F172A',
    headerTitle: 'ستاد اعتکاف شهرستان پردیس',
    subtitle: 'کارت شناسایی معتکف',
    footerText: 'ارائه این کارت هنگام ورود و حضور در برنامه‌ها الزامی است.',
    showPhoto: false,
    showProgramType: true,
  });

  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  async function load() {
    const [tRes, mRes, cRes] = await Promise.all([
      fetch('/api/admin/card-templates'),
      fetch('/api/admin/mosques'),
      fetch('/api/admin/cycles'),
    ]);
    const [tJson, mJson, cJson] = await Promise.all([tRes.json(), mRes.json(), cRes.json()]);
    if (tJson.ok) setTemplates(tJson.data.templates);
    if (mJson.ok) setMosques(mJson.data.mosques);
    if (cJson.ok) setCycles(cJson.data.cycles);
  }

  useEffect(() => {
    load();
  }, []);

  function selectTemplate(t: TemplateItem) {
    setEditingId(t.id);
    setCardType(t.cardType || 'MOTAKAF');
    setName(t.name);
    setMosqueId(t.mosqueId || '');
    setCycleId(t.cycleId || '');
    setLogoPath(t.logoPath);
    setBgPath(t.backgroundImagePath);
    setConfig(t.config);
  }

  async function handleImageUpload(file: File, kind: 'logo' | 'background') {
    const fd = new FormData();
    fd.append('file', file);
    fd.append('kind', kind);
    const res = await fetch('/api/admin/card-templates/upload', { method: 'POST', body: fd });
    const json = await res.json();
    if (!json.ok) {
      setErr(json.error || 'بارگذاری تصویر انجام نشد.');
      return;
    }
    if (kind === 'logo') setLogoPath(json.data.path);
    else setBgPath(json.data.path);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setMsg('');
    setErr('');
    const res = await fetch('/api/admin/card-templates', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id: editingId || undefined,
        cardType,
        name,
        mosqueId: mosqueId || null,
        cycleId: cycleId || null,
        logoPath,
        backgroundImagePath: bgPath,
        config,
      }),
    });
    const json = await res.json();
    if (!json.ok) {
      setErr(json.error || 'ذخیره قالب انجام نشد.');
      return;
    }
    setMsg('قالب کارت ذخیره شد و برای کارت‌های جدید این مسجد اعمال می‌شود.');
    await load();
  }

  const previewMosqueName =
    mosques.find((m) => m.id === mosqueId)?.name || 'مسجد جامع امام علی (ع)';
  const previewCycleTitle = cycles.find((c) => c.id === cycleId)?.title || 'اعتکاف سال ۱۴۰۶';

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900">طراحی قالب کارت‌های مساجد</h1>
        <p className="mt-1 text-sm text-slate-600">
          تنظیم لوگو، تصویر پس‌زمینه، رنگ‌بندی و متن‌های کارت هر مسجد یا هر دوره بدون نیاز به کدنویسی
        </p>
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

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => {
            setEditingId('');
            setName('قالب اختصاصی جدید');
          }}
          className="min-h-10 rounded-xl border border-emerald-800 px-3 text-xs font-bold text-emerald-800"
        >
          + ساخت قالب جدید
        </button>
        {templates.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => selectTemplate(t)}
            className={`min-h-10 rounded-xl border px-3 text-xs font-medium ${
              editingId === t.id
                ? 'border-emerald-800 bg-emerald-800 text-white'
                : 'border-slate-300 bg-white text-slate-700'
            }`}
          >
            {t.name}
          </button>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.2fr_1fr]">
        <form
          onSubmit={handleSave}
          className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5"
        >
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium">نوع کارت</label>
              <select
                value={cardType}
                onChange={(e) => setCardType(e.target.value as 'MOTAKAF' | 'KHADEM')}
                className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm"
              >
                <option value="MOTAKAF">کارت معتکفین</option>
                <option value="KHADEM">کارت خادمین</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">نام قالب</label>
              <input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="min-h-11 w-full rounded-xl border border-slate-300 px-3 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">مسجد (خالی = پیش‌فرض شهرستان)</label>
              <select
                value={mosqueId}
                onChange={(e) => setMosqueId(e.target.value)}
                className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm"
              >
                <option value="">همه مساجد (پیش‌فرض)</option>
                {mosques.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">دوره (خالی = همه دوره‌ها)</label>
              <select
                value={cycleId}
                onChange={(e) => setCycleId(e.target.value)}
                className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm"
              >
                <option value="">همه دوره‌ها</option>
                {cycles.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="mb-1 block text-xs font-medium">رنگ اصلی</label>
                <input
                  type="color"
                  value={config.primaryColor}
                  onChange={(e) => setConfig({ ...config, primaryColor: e.target.value })}
                  className="h-11 w-full cursor-pointer rounded-xl border border-slate-300 p-1"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">رنگ نوار دوم</label>
                <input
                  type="color"
                  value={config.accentColor}
                  onChange={(e) => setConfig({ ...config, accentColor: e.target.value })}
                  className="h-11 w-full cursor-pointer rounded-xl border border-slate-300 p-1"
                />
              </div>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium">تیتر بالای کارت</label>
              <input
                value={config.headerTitle}
                onChange={(e) => setConfig({ ...config, headerTitle: e.target.value })}
                className="min-h-11 w-full rounded-xl border border-slate-300 px-3 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">عنوان کارت</label>
              <input
                value={config.subtitle}
                onChange={(e) => setConfig({ ...config, subtitle: e.target.value })}
                className="min-h-11 w-full rounded-xl border border-slate-300 px-3 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium">متن پایین کارت</label>
            <input
              value={config.footerText}
              onChange={(e) => setConfig({ ...config, footerText: e.target.value })}
              className="min-h-11 w-full rounded-xl border border-slate-300 px-3 text-sm"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 p-3 text-xs font-medium hover:bg-slate-50">
              <Upload className="h-4 w-4" aria-hidden="true" />
              <span>بارگذاری لوگوی مسجد</span>
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) handleImageUpload(f, 'logo');
                }}
              />
            </label>
            <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 p-3 text-xs font-medium hover:bg-slate-50">
              <Upload className="h-4 w-4" aria-hidden="true" />
              <span>بارگذاری تصویر پس‌زمینه کارت</span>
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) handleImageUpload(f, 'background');
                }}
              />
            </label>
          </div>

          <div className="flex flex-wrap gap-4 text-sm">
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={config.showPhoto}
                onChange={(e) => setConfig({ ...config, showPhoto: e.target.checked })}
                className="h-4 w-4 accent-emerald-800"
              />
              <span>نمایش عکس معتکف (در صورت وجود)</span>
            </label>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={config.showProgramType}
                onChange={(e) => setConfig({ ...config, showProgramType: e.target.checked })}
                className="h-4 w-4 accent-emerald-800"
              />
              <span>نمایش نوع برنامه</span>
            </label>
          </div>

          <button
            type="submit"
            className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-emerald-800 px-5 text-sm font-bold text-white hover:bg-emerald-900"
          >
            <Save className="h-4 w-4" aria-hidden="true" />
            <span>ذخیره قالب کارت</span>
          </button>
        </form>

        <div className="space-y-3">
          <p className="text-sm font-bold text-slate-700">پیش‌نمایش زنده کارت دیجیتال:</p>
          <DigitalCardView
            config={config}
            cardType={cardType}
            mosqueName={previewMosqueName}
            cycleTitle={previewCycleTitle}
            fullName={cardType === 'KHADEM' ? 'محمدرضایی (خادم نمونه)' : 'علی محمدی (نمونه)'}
            cardNumber={cardType === 'KHADEM' ? 'KHD-1406-123456' : 'ETK-1406-123456'}
            programType="STUDENT_BOYS"
            roleTitle={cardType === 'KHADEM' ? 'انتظامات و پذیرش' : null}
            logoUrl={logoPath ? `/api/uploads/${logoPath}` : null}
            backgroundUrl={bgPath ? `/api/uploads/${bgPath}` : null}
          />
        </div>
      </div>
    </div>
  );
}
