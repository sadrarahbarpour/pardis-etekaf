import { AlertTriangle, CheckCircle2 } from 'lucide-react';
import { PublicHeader, StatusBadge } from '@/components/PublicHeader';
import { PAYMENT_STATUS_LABELS, PROGRAM_TYPE_LABELS } from '@/lib/labels';
import { formatToman, toPersianDigits } from '@/lib/jalali';
import { getPublicCardByToken } from '@/modules/cards/service';
import { getSystemSettings } from '@/modules/settings/service';

export const dynamic = 'force-dynamic';

export default async function VerifyCardPage(props: {
  params: Promise<{ verifyToken: string }>;
}) {
  const { verifyToken } = await props.params;
  const settings = await getSystemSettings();
  const card = await getPublicCardByToken(verifyToken, settings.publicBaseUrl);

  return (
    <div className="min-h-screen bg-slate-50">
      <PublicHeader title={settings.systemTitle} />

      <main className="mx-auto max-w-lg px-4 py-10">
        {!card ? (
          <div className="rounded-2xl border border-red-300 bg-red-50 p-6 text-center text-red-900">
            <AlertTriangle className="mx-auto h-10 w-10 text-red-700" aria-hidden="true" />
            <h1 className="mt-3 text-lg font-bold">کارت شناسایی یافت نشد</h1>
            <p className="mt-1 text-sm">
              کد QR اسکن‌شده نامعتبر است یا چنین کارتی در سامانه ثبت نشده است.
            </p>
          </div>
        ) : (
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
            <div className="text-center">
              {card.isValid ? (
                <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-700" aria-hidden="true" />
              ) : (
                <AlertTriangle className="mx-auto h-12 w-12 text-red-700" aria-hidden="true" />
              )}
              <h1 className="mt-3 text-xl font-extrabold text-slate-900">
                {card.isValid ? 'کارت اعتکاف معتبر است' : 'کارت اعتکاف نامعتبر یا باطل‌شده است'}
              </h1>
              <div className="mt-2">
                <StatusBadge status={card.isValid ? 'ACTIVE' : 'REVOKED'} />
              </div>
            </div>

            <dl className="mt-6 space-y-3 border-t border-slate-200 pt-4 text-sm">
              <div className="flex justify-between gap-4">
                <dt className="text-slate-500">نام و نام خانوادگی</dt>
                <dd className="font-bold">
                  {card.firstName} {card.lastName}
                </dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-slate-500">شماره کارت</dt>
                <dd className="font-mono font-bold" dir="ltr">
                  {toPersianDigits(card.cardNumber)}
                </dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-slate-500">مسجد</dt>
                <dd className="font-semibold">{card.mosqueName}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-slate-500">نوع کارت</dt>
                <dd className="font-bold">
                  {card.cardType === 'KHADEM' ? 'کارت خادم افتخاری' : 'کارت معتکف'}
                </dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-slate-500">دوره</dt>
                <dd>{card.cycleTitle}</dd>
              </div>
              {card.cardType === 'KHADEM' && card.roleTitle ? (
                <div className="flex justify-between gap-4">
                  <dt className="text-slate-500">مسئولیت خدمت</dt>
                  <dd className="font-semibold">{card.roleTitle}</dd>
                </div>
              ) : card.programType ? (
                <div className="flex justify-between gap-4">
                  <dt className="text-slate-500">برنامه</dt>
                  <dd>{PROGRAM_TYPE_LABELS[card.programType] || card.programType}</dd>
                </div>
              ) : null}
              {card.cardType === 'MOTAKAF' && card.paymentStatus ? (
                <div className="flex justify-between gap-4">
                  <dt className="text-slate-500">وضعیت پرداخت</dt>
                  <dd className="font-bold">
                    {PAYMENT_STATUS_LABELS[card.paymentStatus] || card.paymentStatus}
                    {card.feeSnapshotToman && card.feeSnapshotToman > 0
                      ? ` (${formatToman(card.feeSnapshotToman)})`
                      : ''}
                  </dd>
                </div>
              ) : null}
            </dl>
          </div>
        )}
      </main>
    </div>
  );
}
