'use client';

import { useEffect, useState } from 'react';
import { CheckSquare, FileDown, FileText, Square } from 'lucide-react';
import { toPersianDigits } from '@/lib/jalali';

interface CertRow {
  registrationId: string;
  trackingCode: string;
  firstName: string;
  lastName: string;
  nationalCode: string;
  computedAge: number;
  isAttendanceConfirmed: boolean;
  mosqueName: string;
  cycleTitle: string;
  certificateId: string | null;
  certificateNumber: string | null;
}

export default function AdminCertificatesPage() {
  const [items, setItems] = useState<CertRow[]>([]);
  const [requireAttendance, setRequireAttendance] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  async function load() {
    const res = await fetch('/api/admin/certificates');
    const json = await res.json();
    if (json.ok) {
      setItems(json.data.items);
      setRequireAttendance(json.data.certificateRequireAttendance);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function toggleAttendance(row: CertRow) {
    setErr('');
    const res = await fetch(`/api/admin/registrations/${row.registrationId}/attendance`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ confirmed: !row.isAttendanceConfirmed }),
    });
    if (res.ok) await load();
  }

  async function handleIssue(registrationId: string) {
    setMsg('');
    setErr('');
    const res = await fetch('/api/admin/certificates/issue', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ registrationId }),
    });
    const json = await res.json();
    if (!json.ok) {
      setErr(json.error || 'صدور گواهی انجام نشد.');
      return;
    }
    setMsg(`گواهی شماره ${toPersianDigits(json.data.certificate.certificateNumber)} صادر شد.`);
    await load();
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900">صدور گواهی حضور مدارس (PDF)</h1>
        <p className="mt-1 text-sm text-slate-600">
          {requireAttendance
            ? 'طبق تنظیمات فعلی، پیش از صدور گواهی باید حضور واقعی معتکف تأیید شود.'
            : 'برای تمام معتکفین تأییدشده امکان صدور گواهی رسمی و چاپ PDF وجود دارد (قابل تغییر در تنظیمات).'}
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

      <div className="rounded-2xl border border-slate-200 bg-white p-4">
        <div tabIndex={0} role="region" aria-label="گواهی‌های حضور" className="table-wrapper">
          <table className="w-full text-right text-sm">
            <thead className="border-b border-slate-200 text-xs text-slate-500">
              <tr>
                <th className="py-2.5 pl-3">نام معتکف</th>
                <th className="py-2.5 px-3">کد ملی / سن</th>
                <th className="py-2.5 px-3">مسجد</th>
                <th className="py-2.5 px-3">تأیید حضور واقعی</th>
                <th className="py-2.5 pr-3">گواهی PDF</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {items.map((r) => (
                <tr key={r.registrationId}>
                  <td className="py-3 pl-3 font-bold">
                    {r.firstName} {r.lastName}
                  </td>
                  <td className="py-3 px-3 text-xs">
                    <span className="font-mono" dir="ltr">
                      {toPersianDigits(r.nationalCode)}
                    </span>{' '}
                    • {toPersianDigits(r.computedAge)} سال
                  </td>
                  <td className="py-3 px-3 text-xs">{r.mosqueName}</td>
                  <td className="py-3 px-3">
                    <button
                      type="button"
                      onClick={() => toggleAttendance(r)}
                      className={`inline-flex min-h-9 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-semibold ${
                        r.isAttendanceConfirmed
                          ? 'border-emerald-300 bg-emerald-50 text-emerald-900'
                          : 'border-slate-300 bg-white text-slate-600'
                      }`}
                    >
                      {r.isAttendanceConfirmed ? (
                        <CheckSquare className="h-4 w-4" aria-hidden="true" />
                      ) : (
                        <Square className="h-4 w-4" aria-hidden="true" />
                      )}
                      <span>{r.isAttendanceConfirmed ? 'حاضر بود' : 'ثبت حضور'}</span>
                    </button>
                  </td>
                  <td className="py-3 pr-3">
                    {r.certificateId ? (
                      <a
                        href={`/api/admin/certificates/${r.certificateId}/pdf`}
                        target="_blank"
                        className="inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-emerald-800 px-3 text-xs font-semibold text-white hover:bg-emerald-900"
                      >
                        <FileDown className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>دانلود PDF ({toPersianDigits(r.certificateNumber)})</span>
                      </a>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleIssue(r.registrationId)}
                        className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-emerald-700 px-3 text-xs font-semibold text-emerald-800 hover:bg-emerald-50"
                      >
                        <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>صدور گواهی</span>
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
