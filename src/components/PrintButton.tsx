'use client';

import { Printer } from 'lucide-react';

export function PrintButton() {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-emerald-800 px-4 py-2 text-sm font-bold text-white hover:bg-emerald-900"
    >
      <Printer className="h-4 w-4" aria-hidden="true" />
      <span>چاپ / ذخیره PDF کارت</span>
    </button>
  );
}
