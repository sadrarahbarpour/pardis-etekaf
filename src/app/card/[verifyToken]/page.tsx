import Link from 'next/link';
import { notFound } from 'next/navigation';
import { AlertTriangle, CheckCircle2 } from 'lucide-react';
import { DigitalCardView } from '@/components/DigitalCardView';
import { PublicHeader } from '@/components/PublicHeader';
import { PrintButton } from '@/components/PrintButton';
import { getPublicCardByToken } from '@/modules/cards/service';
import { getSystemSettings } from '@/modules/settings/service';

export const dynamic = 'force-dynamic';

export default async function PublicCardPage(props: {
  params: Promise<{ verifyToken: string }>;
}) {
  const { verifyToken } = await props.params;
  const settings = await getSystemSettings();
  const card = await getPublicCardByToken(verifyToken, settings.publicBaseUrl);

  if (!card) {
    notFound();
  }

  return (
    <div className="min-h-screen bg-slate-100">
      <PublicHeader title={settings.systemTitle} />

      <main className="mx-auto max-w-2xl space-y-6 px-4 py-8">
        <div className="no-print flex flex-wrap items-center justify-between gap-3">
          {card.isValid ? (
            <div className="inline-flex items-center gap-2 rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-2 text-sm font-bold text-emerald-900">
              <CheckCircle2 className="h-5 w-5 text-emerald-700" aria-hidden="true" />
              <span>این کارت دیجیتال معتبر و صادرشده است.</span>
            </div>
          ) : (
            <div className="inline-flex items-center gap-2 rounded-xl border border-red-300 bg-red-50 px-4 py-2 text-sm font-bold text-red-900">
              <AlertTriangle className="h-5 w-5 text-red-700" aria-hidden="true" />
              <span>این کارت باطل شده است.</span>
            </div>
          )}

          <PrintButton />
        </div>

        <DigitalCardView
          config={card.templateConfig}
          cardType={card.cardType}
          mosqueName={card.mosqueName}
          cycleTitle={card.cycleTitle}
          fullName={`${card.firstName || ''} ${card.lastName || ''}`.trim()}
          cardNumber={card.cardNumber}
          programType={card.programType}
          roleTitle={card.roleTitle}
          paymentMethod={card.paymentMethod}
          paymentStatus={card.paymentStatus}
          feeSnapshotToman={card.feeSnapshotToman}
          logoUrl={card.templateLogoPath ? `/api/uploads/${card.templateLogoPath}` : null}
          backgroundUrl={card.templateBgPath ? `/api/uploads/${card.templateBgPath}` : null}
          photoUrl={card.photoPath ? `/api/uploads/${card.photoPath}` : null}
          qrDataUrl={card.qrDataUrl}
        />

        <div className="no-print text-center text-xs text-slate-500">
          <Link href={`/card/verify/${card.verifyToken}`} className="underline hover:text-slate-800">
            مشاهده صفحه اعتبارسنجی کارت
          </Link>
        </div>
      </main>
    </div>
  );
}
