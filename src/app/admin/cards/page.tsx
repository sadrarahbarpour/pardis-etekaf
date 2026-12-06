'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Ban, ExternalLink } from 'lucide-react';
import { StatusBadge } from '@/components/PublicHeader';
import { PROGRAM_TYPE_LABELS } from '@/lib/labels';
import { formatJalaliDateTime, toPersianDigits } from '@/lib/jalali';

interface IssuedCardRow {
  id: string;
  cardNumber: string;
  verifyToken: string;
  status: string;
  issuedAt: string;
  mosqueName: string;
  cycleTitle: string;
  firstName: string | null;
  lastName: string | null;
  trackingCode: string | null;
  programType: string | null;
}

export default function AdminCardsPage() {
  const [cards, setCards] = useState<IssuedCardRow[]>([]);
  const [loading, setLoading] = useState(true);

  async function load() {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/cards');
      const json = await res.json();
      if (json.ok) setCards(json.data.cards);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function handleRevoke(id: string) {
    if (!window.confirm('آیا از ابطال این کارت مطمئن هستید؟')) return;
    await fetch(`/api/admin/cards/${id}/revoke`, { method: 'POST' });
    await load();
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900">کارت‌های دیجیتال صادرشده</h1>
        <p className="mt-1 text-sm text-slate-600">
          مشاهده، چاپ یا ابطال کارت‌های صادرشده برای معتکفین تأییدشده
        </p>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-4">
        {loading ? (
          <p className="py-8 text-center text-sm text-slate-500">در حال بارگذاری کارت‌ها...</p>
        ) : cards.length === 0 ? (
          <p className="py-8 text-center text-sm text-slate-500">هنوز کارتی صادر نشده است.</p>
        ) : (
          <div tabIndex={0} role="region" aria-label="فهرست کارت‌ها" className="table-wrapper">
            <table className="w-full text-right text-sm">
              <thead className="border-b border-slate-200 text-xs text-slate-500">
                <tr>
                  <th className="py-3 pl-3">شماره کارت</th>
                  <th className="py-3 px-3">نام معتکف</th>
                  <th className="py-3 px-3">مسجد و برنامه</th>
                  <th className="py-3 px-3">تاریخ صدور</th>
                  <th className="py-3 px-3">وضعیت</th>
                  <th className="py-3 pr-3">عملیات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {cards.map((c) => (
                  <tr key={c.id}>
                    <td className="py-3 pl-3 font-mono text-xs font-bold" dir="ltr">
                      {toPersianDigits(c.cardNumber)}
                    </td>
                    <td className="py-3 px-3 font-bold">
                      {c.firstName} {c.lastName}
                    </td>
                    <td className="py-3 px-3 text-xs">
                      <p className="font-semibold">{c.mosqueName}</p>
                      <p className="text-slate-500">
                        {c.programType ? PROGRAM_TYPE_LABELS[c.programType] : ''}
                      </p>
                    </td>
                    <td className="py-3 px-3 text-xs text-slate-600">
                      {formatJalaliDateTime(c.issuedAt)}
                    </td>
                    <td className="py-3 px-3">
                      <StatusBadge status={c.status} />
                    </td>
                    <td className="py-3 pr-3">
                      <div className="flex gap-2">
                        <Link
                          href={`/card/${c.verifyToken}`}
                          target="_blank"
                          className="inline-flex min-h-9 items-center gap-1 rounded-lg bg-emerald-800 px-3 text-xs font-semibold text-white hover:bg-emerald-900"
                        >
                          <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>مشاهده و چاپ</span>
                        </Link>
                        {c.status === 'ACTIVE' ? (
                          <button
                            type="button"
                            onClick={() => handleRevoke(c.id)}
                            className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-red-300 px-2.5 text-xs font-semibold text-red-700 hover:bg-red-50"
                          >
                            <Ban className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>ابطال</span>
                          </button>
                        ) : null}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
