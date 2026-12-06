'use client';

import { useEffect, useState } from 'react';
import { RefreshCw, Save, Send } from 'lucide-react';
import { formatJalaliDateTime, toPersianDigits } from '@/lib/jalali';

interface SmsLog {
  id: string;
  recipientMobile: string;
  templateKey: string;
  messageBody: string;
  providerName: string;
  status: string;
  errorMessage: string | null;
  createdAt: string;
  mosqueName: string | null;
}

interface SmsTemplate {
  key: string;
  title: string;
  bodyTemplate: string;
  isActive: boolean;
}

export default function AdminSmsPage() {
  const [providerName, setProviderName] = useState('sandbox');
  const [logs, setLogs] = useState<SmsLog[]>([]);
  const [templates, setTemplates] = useState<SmsTemplate[]>([]);

  const [audience, setAudience] = useState<'APPROVED_MOTAKAF' | 'ALL_MOTAKAF' | 'APPROVED_SERVANTS'>(
    'APPROVED_MOTAKAF'
  );
  const [messageBody, setMessageBody] = useState('');
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  async function load() {
    const res = await fetch('/api/admin/sms');
    const json = await res.json();
    if (json.ok) {
      setProviderName(json.data.providerName);
      setLogs(json.data.logs);
      setTemplates(json.data.templates || []);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function handleBulkSend(e: React.FormEvent) {
    e.preventDefault();
    setMsg('');
    setErr('');
    const res = await fetch('/api/admin/sms/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ audience, messageBody }),
    });
    const json = await res.json();
    if (!json.ok) {
      setErr(json.error || 'ارسال پیامک انجام نشد.');
      return;
    }
    setMessageBody('');
    setMsg(
      `اطلاعیه برای ${toPersianDigits(json.data.totalRecipients)} مخاطب ارسال شد (موفق: ${toPersianDigits(json.data.sentCount)}).`
    );
    await load();
  }

  async function saveTemplate(t: SmsTemplate) {
    const res = await fetch('/api/admin/sms/templates', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ key: t.key, bodyTemplate: t.bodyTemplate, isActive: t.isActive }),
    });
    if (res.ok) setMsg(`قالب «${t.title}» ذخیره شد.`);
  }

  async function retryLog(id: string) {
    await fetch(`/api/admin/sms/${id}/retry`, { method: 'POST' });
    await load();
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">مدیریت پیامک‌ها و اطلاعیه‌ها</h1>
          <p className="mt-1 text-sm text-slate-600">
            سرویس‌دهنده فعال: <strong className="font-mono">{providerName}</strong> (قابل تغییر از
            تنظیمات محیطی سرور)
          </p>
        </div>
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

      <section className="rounded-2xl border border-slate-200 bg-white p-5">
        <h2 className="mb-3 text-base font-bold">ارسال اطلاعیه یا دعوت نظرسنجی</h2>
        <form onSubmit={handleBulkSend} className="space-y-3">
          <select
            value={audience}
            onChange={(e) => setAudience(e.target.value as typeof audience)}
            className="min-h-11 rounded-xl border border-slate-300 bg-white px-3 text-sm"
          >
            <option value="APPROVED_MOTAKAF">معتکفین تأییدشده</option>
            <option value="ALL_MOTAKAF">تمام ثبت‌نام‌کنندگان فعال</option>
            <option value="APPROVED_SERVANTS">خادمین تأییدشده</option>
          </select>
          <textarea
            required
            rows={3}
            placeholder="متن پیامک اطلاعیه را بنویسید..."
            value={messageBody}
            onChange={(e) => setMessageBody(e.target.value)}
            className="w-full rounded-xl border border-slate-300 p-3 text-sm"
          />
          <button
            type="submit"
            className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-emerald-800 px-5 text-sm font-bold text-white"
          >
            <Send className="h-4 w-4" aria-hidden="true" />
            <span>ارسال پیامک گروهی</span>
          </button>
        </form>
      </section>

      {templates.length > 0 ? (
        <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5">
          <h2 className="text-base font-bold">قالب‌های متنی پیامک (قابل ویرایش)</h2>
          {templates.map((t, idx) => (
            <div key={t.key} className="space-y-2 rounded-xl border border-slate-200 p-3 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-bold text-slate-900">{t.title}</span>
                <span className="font-mono text-slate-500">{t.key}</span>
              </div>
              <textarea
                rows={2}
                value={t.bodyTemplate}
                onChange={(e) => {
                  const next = [...templates];
                  next[idx].bodyTemplate = e.target.value;
                  setTemplates(next);
                }}
                className="w-full rounded-lg border border-slate-300 p-2 text-xs"
              />
              <button
                type="button"
                onClick={() => saveTemplate(t)}
                className="inline-flex min-h-9 items-center gap-1 rounded-lg bg-emerald-800 px-3 text-xs font-semibold text-white"
              >
                <Save className="h-3.5 w-3.5" aria-hidden="true" />
                <span>ذخیره قالب</span>
              </button>
            </div>
          ))}
        </section>
      ) : null}

      <section className="rounded-2xl border border-slate-200 bg-white p-5">
        <h2 className="mb-3 text-base font-bold">گزارش پیامک‌های ارسال‌شده</h2>
        <div tabIndex={0} role="region" aria-label="گزارش پیامک‌ها" className="table-wrapper">
          <table className="w-full text-right text-xs">
            <thead className="border-b border-slate-200 text-slate-500">
              <tr>
                <th className="py-2.5 pl-3">شماره گیرنده</th>
                <th className="py-2.5 px-3">متن پیامک</th>
                <th className="py-2.5 px-3">وضعیت</th>
                <th className="py-2.5 px-3">زمان</th>
                <th className="py-2.5 pr-3">عملیات</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {logs.map((l) => (
                <tr key={l.id}>
                  <td className="py-2.5 pl-3 font-mono" dir="ltr">
                    {toPersianDigits(l.recipientMobile)}
                  </td>
                  <td className="max-w-md py-2.5 px-3">{l.messageBody}</td>
                  <td className="py-2.5 px-3">
                    <span
                      className={`rounded-full px-2 py-0.5 font-semibold ${
                        l.status === 'SENT'
                          ? 'bg-emerald-100 text-emerald-900'
                          : 'bg-red-100 text-red-900'
                      }`}
                    >
                      {l.status === 'SENT' ? 'ارسال‌شده' : 'ناموفق'}
                    </span>
                  </td>
                  <td className="py-2.5 px-3">{formatJalaliDateTime(l.createdAt)}</td>
                  <td className="py-2.5 pr-3">
                    <button
                      type="button"
                      onClick={() => retryLog(l.id)}
                      className="inline-flex min-h-8 items-center gap-1 rounded-lg border border-slate-300 px-2.5 text-xs"
                    >
                      <RefreshCw className="h-3 w-3" aria-hidden="true" />
                      <span>ارسال مجدد</span>
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
