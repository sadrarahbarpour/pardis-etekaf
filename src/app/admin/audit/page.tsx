'use client';

import { useEffect, useState } from 'react';
import { formatJalaliDateTime } from '@/lib/jalali';

interface AuditRow {
  id: string;
  actorRole: string;
  actorName: string | null;
  mosqueName: string | null;
  action: string;
  entityType: string;
  entityId: string;
  ipAddress: string | null;
  createdAt: string;
}

export default function AdminAuditPage() {
  const [logs, setLogs] = useState<AuditRow[]>([]);

  useEffect(() => {
    fetch('/api/admin/audit')
      .then((r) => r.json())
      .then((j) => {
        if (j.ok) setLogs(j.data.logs);
      });
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900">سوابق تغییرات مدیریتی</h1>
        <p className="mt-1 text-sm text-slate-600">
          ثبت خودکار ورود مدیران، تأیید یا رد درخواست‌ها و تغییرات تنظیمات سامانه
        </p>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-4">
        <div tabIndex={0} role="region" aria-label="سوابق تغییرات" className="table-wrapper">
          <table className="w-full text-right text-xs">
            <thead className="border-b border-slate-200 text-slate-500">
              <tr>
                <th className="py-2.5 pl-3">زمان</th>
                <th className="py-2.5 px-3">انجام‌دهنده</th>
                <th className="py-2.5 px-3">عملیات</th>
                <th className="py-2.5 px-3">مسجد</th>
                <th className="py-2.5 pr-3">نشانی IP</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {logs.map((l) => (
                <tr key={l.id}>
                  <td className="py-2.5 pl-3">{formatJalaliDateTime(l.createdAt)}</td>
                  <td className="py-2.5 px-3 font-semibold">{l.actorName || l.actorRole}</td>
                  <td className="py-2.5 px-3 font-mono" dir="ltr">
                    {l.action}
                  </td>
                  <td className="py-2.5 px-3">{l.mosqueName || '-'}</td>
                  <td className="py-2.5 pr-3 font-mono" dir="ltr">
                    {l.ipAddress || '-'}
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
