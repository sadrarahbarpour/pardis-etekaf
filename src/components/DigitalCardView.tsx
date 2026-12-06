'use client';

import type { CardTemplateConfig } from '@/db/schema';
import { PROGRAM_TYPE_LABELS } from '@/lib/labels';
import { toPersianDigits } from '@/lib/jalali';

export interface DigitalCardPreviewProps {
  config: CardTemplateConfig;
  cardType?: 'MOTAKAF' | 'KHADEM';
  mosqueName: string;
  cycleTitle: string;
  fullName: string;
  cardNumber: string;
  programType?: string | null;
  roleTitle?: string | null;
  logoUrl?: string | null;
  backgroundUrl?: string | null;
  photoUrl?: string | null;
  qrDataUrl?: string | null;
}

export function DigitalCardView({
  config,
  cardType = 'MOTAKAF',
  mosqueName,
  cycleTitle,
  fullName,
  cardNumber,
  programType,
  roleTitle,
  logoUrl,
  backgroundUrl,
  photoUrl,
  qrDataUrl,
}: DigitalCardPreviewProps) {
  const isKhadem = cardType === 'KHADEM';
  const programLabel = programType ? PROGRAM_TYPE_LABELS[programType] || programType : '';

  return (
    <article
      className="relative mx-auto w-full max-w-md overflow-hidden rounded-2xl border-2 bg-white shadow-lg print:shadow-none"
      style={{
        borderColor: config.primaryColor,
        color: config.textColor || '#0F172A',
      }}
    >
      {backgroundUrl ? (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-cover bg-center opacity-15"
          style={{ backgroundImage: `url(${backgroundUrl})` }}
        />
      ) : null}

      <header
        className="relative flex items-center justify-between gap-3 px-5 py-4 text-white"
        style={{ backgroundColor: config.primaryColor }}
      >
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-xs font-medium opacity-90">{config.headerTitle}</p>
            {isKhadem ? (
              <span
                className="rounded-full px-2 py-0.5 text-[10px] font-extrabold text-slate-950"
                style={{ backgroundColor: config.accentColor }}
              >
                خادم افتخاری
              </span>
            ) : null}
          </div>
          <h2 className="mt-0.5 text-lg font-bold">{config.subtitle}</h2>
          <p className="mt-0.5 text-xs opacity-90">{cycleTitle}</p>
        </div>
        {logoUrl ? (
          <img
            src={logoUrl}
            alt="لوگوی مسجد"
            className="h-14 w-14 shrink-0 rounded-xl border border-white/30 bg-white object-contain p-1"
          />
        ) : (
          <div
            className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-white/30 text-xs font-bold"
            style={{ backgroundColor: config.accentColor }}
          >
            {isKhadem ? 'خادم' : 'اعتکاف'}
          </div>
        )}
      </header>

      <div
        className="h-1.5 w-full"
        style={{ backgroundColor: config.accentColor }}
        aria-hidden="true"
      />

      <div className="relative space-y-4 p-5">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0 flex-1 space-y-2.5">
            <div>
              <span className="block text-xs text-slate-500">
                {isKhadem ? 'نام و نام خانوادگی خادم' : 'نام و نام خانوادگی معتکف'}
              </span>
              <p className="text-lg font-bold">{fullName}</p>
            </div>

            <div>
              <span className="block text-xs text-slate-500">
                {isKhadem ? 'محل خدمت' : 'مسجد محل اعتکاف'}
              </span>
              <p className="text-sm font-semibold">{mosqueName}</p>
            </div>

            {isKhadem && roleTitle ? (
              <div>
                <span className="block text-xs text-slate-500">مسئولیت و بخش خدمت</span>
                <p className="text-sm font-bold" style={{ color: config.primaryColor }}>
                  {roleTitle}
                </p>
              </div>
            ) : null}

            {!isKhadem && config.showProgramType && programLabel ? (
              <div>
                <span className="block text-xs text-slate-500">نوع برنامه</span>
                <p className="text-sm font-medium">{programLabel}</p>
              </div>
            ) : null}

            <div>
              <span className="block text-xs text-slate-500">شناسه اختصاصی کارت</span>
              <p className="font-mono text-sm font-bold tracking-wide" dir="ltr">
                {toPersianDigits(cardNumber)}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 flex-col items-center gap-3">
            {config.showPhoto && photoUrl ? (
              <img
                src={photoUrl}
                alt={`عکس ${fullName}`}
                className="h-24 w-20 rounded-xl border border-slate-300 object-cover"
              />
            ) : null}

            {qrDataUrl ? (
              <div className="rounded-xl border border-slate-200 bg-white p-1.5 shadow-sm">
                <img
                  src={qrDataUrl}
                  alt="کد QR اعتبارسنجی کارت"
                  className="h-24 w-24 object-contain"
                />
              </div>
            ) : (
              <div className="flex h-24 w-24 items-center justify-center rounded-xl border border-dashed border-slate-300 bg-slate-50 text-center text-xs text-slate-500">
                QR اعتبارسنجی
              </div>
            )}
          </div>
        </div>

        {config.footerText ? (
          <footer className="border-t border-slate-200 pt-3 text-xs leading-6 text-slate-600">
            {config.footerText}
          </footer>
        ) : null}
      </div>
    </article>
  );
}
