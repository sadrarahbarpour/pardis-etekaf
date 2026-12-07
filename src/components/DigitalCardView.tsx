'use client';

import type { CardTemplateConfig } from '@/db/schema';
import { PROGRAM_TYPE_LABELS } from '@/lib/labels';
import { formatToman, toPersianDigits } from '@/lib/jalali';

export interface DigitalCardPreviewProps {
  config: CardTemplateConfig;
  cardType?: 'MOTAKAF' | 'KHADEM';
  mosqueName: string;
  cycleTitle: string;
  fullName: string;
  cardNumber: string;
  programType?: string | null;
  roleTitle?: string | null;
  paymentMethod?: string | null;
  paymentStatus?: string | null;
  feeSnapshotToman?: number | null;
  logoUrl?: string | null;
  backgroundUrl?: string | null;
  photoUrl?: string | null;
  qrDataUrl?: string | null;
}

function CornerArabesque({ className, color }: { className: string; color: string }) {
  return (
    <svg
      viewBox="0 0 64 64"
      aria-hidden="true"
      className={`pointer-events-none h-11 w-11 ${className}`}
      fill="none"
    >
      <path
        d="M4 4 H56 C40 6 24 14 14 24 C10 34 6 44 4 56 Z"
        fill={color}
        fillOpacity="0.09"
      />
      <path
        d="M4 4 H54 M4 4 V54 M10 10 C24 10 34 15 41 22 C28 21 21 28 22 41 C15 34 10 24 10 10 Z"
        stroke={color}
        strokeWidth="1.4"
        strokeOpacity="0.65"
      />
      <circle cx="15" cy="15" r="2.2" fill={color} fillOpacity="0.8" />
    </svg>
  );
}

function MosqueArchSilhouette() {
  return (
    <svg
      viewBox="0 0 360 72"
      aria-hidden="true"
      className="pointer-events-none absolute inset-x-0 bottom-0 h-14 w-full opacity-20"
      preserveAspectRatio="none"
      fill="currentColor"
    >
      <path d="M0 72 V58 H44 V30 L50 18 L56 30 V58 H115 C118 35 142 18 180 10 C218 18 242 35 245 58 H304 V30 L310 18 L316 30 V58 H360 V72 Z" />
    </svg>
  );
}

function ShamsehDivider({ color }: { color: string }) {
  return (
    <div className="my-1 flex items-center gap-2" aria-hidden="true">
      <div className="h-px flex-1" style={{ backgroundColor: `${color}55` }} />
      <svg viewBox="0 0 32 32" className="h-5 w-5 shrink-0" fill="none">
        <path
          d="M16 2 L19.5 11.5 L29 16 L19.5 20.5 L16 30 L12.5 20.5 L3 16 L12.5 11.5 Z"
          fill={color}
          fillOpacity="0.22"
          stroke={color}
          strokeWidth="1.2"
        />
        <circle cx="16" cy="16" r="2.5" fill={color} />
      </svg>
      <div className="h-px flex-1" style={{ backgroundColor: `${color}55` }} />
    </div>
  );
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
  paymentMethod,
  paymentStatus,
  feeSnapshotToman,
  logoUrl,
  backgroundUrl,
  photoUrl,
  qrDataUrl,
}: DigitalCardPreviewProps) {
  const isKhadem = cardType === 'KHADEM';
  const programLabel = programType ? PROGRAM_TYPE_LABELS[programType] || programType : '';
  const primary = config.primaryColor || (isKhadem ? '#15315b' : '#0d5c57');
  const gold = config.accentColor || '#c89b3c';

  let paymentBadge: {
    label: string;
    detail: string;
    bg: string;
    border: string;
    text: string;
  } | null = null;

  if (!isKhadem && paymentStatus) {
    if (paymentStatus === 'PAID') {
      paymentBadge = {
        label: 'وضعیت پرداخت: تسویه‌شده (پرداخت کامل)',
        detail:
          feeSnapshotToman && feeSnapshotToman > 0
            ? `مبلغ ${formatToman(feeSnapshotToman)} واریز و تأیید شده است`
            : 'هزینه ثبت‌نام تأیید شده است',
        bg: '#ecfdf5',
        border: '#10b981',
        text: '#065f46',
      };
    } else if (paymentStatus === 'FREE' || paymentMethod === 'FREE') {
      paymentBadge = {
        label: 'وضعیت پرداخت: رایگان',
        detail: 'این برنامه بدون دریافت هزینه ثبت شده است',
        bg: '#f0fdfa',
        border: '#14b8a6',
        text: '#115e59',
      };
    } else if (paymentStatus === 'PAY_AT_MOSQUE' || paymentMethod === 'AT_MOSQUE') {
      paymentBadge = {
        label: 'وضعیت پرداخت: پرداخت درب مسجد هنگام ورود',
        detail:
          feeSnapshotToman && feeSnapshotToman > 0
            ? `مبلغ قابل دریافت در پذیرش مسجد: ${formatToman(feeSnapshotToman)}`
            : 'هزینه هنگام پذیرش در مسجد دریافت می‌شود',
        bg: '#fffbeb',
        border: '#d97706',
        text: '#92400e',
      };
    } else {
      paymentBadge = {
        label: 'وضعیت پرداخت: در انتظار تسویه / تأیید رسید',
        detail:
          feeSnapshotToman && feeSnapshotToman > 0
            ? `مبلغ دوره: ${formatToman(feeSnapshotToman)}`
            : 'نیاز به بررسی امور مالی',
        bg: '#fef2f2',
        border: '#ef4444',
        text: '#991b1b',
      };
    }
  }

  return (
    <article
      className="relative mx-auto w-full max-w-md overflow-hidden rounded-3xl border-[3px] p-1.5 shadow-xl print:shadow-none"
      style={{
        backgroundColor: '#fbf8f0',
        borderColor: gold,
        color: config.textColor || '#0f172a',
      }}
    >
      <div
        className="relative overflow-hidden rounded-[20px] border bg-[#fbf8f0]"
        style={{ borderColor: `${primary}66` }}
      >
        {/* بافت گره‌چینی اسلیمی در پس‌زمینه */}
        <div
          aria-hidden="true"
          className="islamic-bg pointer-events-none absolute inset-0 opacity-75"
        />
        {backgroundUrl ? (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-cover bg-center opacity-15"
            style={{ backgroundImage: `url(${backgroundUrl})` }}
          />
        ) : null}

        {/* تزئینات اسلیمی چهار گوشه */}
        <CornerArabesque className="absolute right-1.5 top-1.5 z-20" color={gold} />
        <CornerArabesque className="absolute left-1.5 top-1.5 z-20 -scale-x-100" color={gold} />
        <CornerArabesque className="absolute bottom-1.5 right-1.5 z-20 -scale-y-100" color={gold} />
        <CornerArabesque
          className="absolute bottom-1.5 left-1.5 z-20 -scale-x-100 -scale-y-100"
          color={gold}
        />

        {/* سرکارت محرابی با گنبد و مناره */}
        <header
          className="relative overflow-hidden px-6 pb-5 pt-4 text-white"
          style={{
            background: isKhadem
              ? `linear-gradient(135deg, ${primary} 0%, #1e3a8a 55%, #0f172a 100%)`
              : `linear-gradient(135deg, ${primary} 0%, #0f766e 55%, #064e3b 100%)`,
          }}
        >
          <div className="islamic-hero-pattern pointer-events-none absolute inset-0 opacity-50" />
          <MosqueArchSilhouette />

          <p className="relative text-center text-[11px] font-medium tracking-wide text-amber-200">
            بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ
          </p>

          <div className="relative mt-2 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-xs font-medium text-amber-100/95">{config.headerTitle}</p>
                <span
                  className="rounded-full px-2.5 py-0.5 text-[10px] font-extrabold text-slate-950 shadow-xs"
                  style={{ backgroundColor: '#f5d07a' }}
                >
                  {isKhadem ? 'خادم افتخاری' : 'کارت معتکف'}
                </span>
              </div>
              <h2 className="mt-1 text-lg font-black tracking-tight">{config.subtitle}</h2>
              <p className="mt-0.5 text-xs text-white/90">{cycleTitle}</p>
            </div>

            {logoUrl ? (
              <img
                src={logoUrl}
                alt="لوگوی مسجد"
                className="h-14 w-14 shrink-0 rounded-2xl border-2 border-amber-300/70 bg-white object-contain p-1 shadow-xs"
              />
            ) : (
              <div
                className="flex h-13 w-13 shrink-0 items-center justify-center rounded-2xl border-2 border-amber-300/70 text-xs font-extrabold text-slate-950 shadow-xs"
                style={{ backgroundColor: '#f5d07a' }}
              >
                {isKhadem ? 'خادم' : 'اعتکاف'}
              </div>
            )}
          </div>
        </header>

        {/* نوار طلایی زیر سرکارت */}
        <div
          className="h-1.5 w-full"
          style={{
            background: `linear-gradient(90deg, ${gold} 0%, #f5d07a 50%, ${gold} 100%)`,
          }}
          aria-hidden="true"
        />

        <div className="relative z-10 space-y-3.5 p-5">
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0 flex-1 space-y-2.5">
              <div>
                <span className="block text-[11px] font-medium text-slate-500">
                  {isKhadem ? 'نام و نام خانوادگی خادم' : 'نام و نام خانوادگی معتکف'}
                </span>
                <p className="text-lg font-extrabold text-slate-950">{fullName}</p>
              </div>

              <div>
                <span className="block text-[11px] font-medium text-slate-500">
                  {isKhadem ? 'محل خدمت' : 'مسجد محل اعتکاف'}
                </span>
                <p className="text-sm font-bold" style={{ color: primary }}>
                  {mosqueName}
                </p>
              </div>

              {isKhadem && roleTitle ? (
                <div>
                  <span className="block text-[11px] font-medium text-slate-500">
                    مسئولیت و بخش خدمت
                  </span>
                  <p className="text-sm font-bold text-slate-900">{roleTitle}</p>
                </div>
              ) : null}

              {!isKhadem && config.showProgramType && programLabel ? (
                <div>
                  <span className="block text-[11px] font-medium text-slate-500">نوع برنامه</span>
                  <p className="text-sm font-semibold text-slate-800">{programLabel}</p>
                </div>
              ) : null}

              <div>
                <span className="block text-[11px] font-medium text-slate-500">
                  شناسه اختصاصی کارت
                </span>
                <p
                  className="inline-block rounded-lg border px-2.5 py-0.5 font-mono text-xs font-bold tracking-wider"
                  style={{
                    borderColor: `${gold}99`,
                    backgroundColor: '#ffffff',
                    color: primary,
                  }}
                  dir="ltr"
                >
                  {toPersianDigits(cardNumber)}
                </p>
              </div>
            </div>

            <div className="flex shrink-0 flex-col items-center gap-2.5">
              {config.showPhoto && photoUrl ? (
                <img
                  src={photoUrl}
                  alt={`عکس ${fullName}`}
                  className="h-24 w-20 rounded-xl border-2 object-cover shadow-xs"
                  style={{ borderColor: gold }}
                />
              ) : null}

              {qrDataUrl ? (
                <div
                  className="rounded-2xl border-2 bg-white p-1.5 shadow-sm"
                  style={{ borderColor: `${gold}cc` }}
                >
                  <img
                    src={qrDataUrl}
                    alt="کد QR اعتبارسنجی کارت"
                    className="h-24 w-24 object-contain"
                  />
                </div>
              ) : (
                <div
                  className="flex h-24 w-24 items-center justify-center rounded-2xl border-2 border-dashed bg-white/80 text-center text-xs text-slate-500"
                  style={{ borderColor: gold }}
                >
                  QR اعتبارسنجی
                </div>
              )}
            </div>
          </div>

          {paymentBadge ? (
            <div
              className="rounded-xl border px-3.5 py-2.5"
              style={{
                backgroundColor: paymentBadge.bg,
                borderColor: paymentBadge.border,
                color: paymentBadge.text,
              }}
            >
              <p className="text-xs font-extrabold">{paymentBadge.label}</p>
              <p className="mt-0.5 text-[11px] opacity-90">{paymentBadge.detail}</p>
            </div>
          ) : null}

          <ShamsehDivider color={gold} />

          {config.footerText ? (
            <footer className="text-center text-[11px] leading-6 text-slate-600">
              {config.footerText}
            </footer>
          ) : null}
        </div>
      </div>
    </article>
  );
}
