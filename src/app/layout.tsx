import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'سامانه جامع اعتکاف شهرستان پردیس',
  description: 'ثبت‌نام یکپارچه اعتکاف، انتخاب مسجد و دریافت کارت دیجیتال در شهرستان پردیس',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="fa" dir="rtl">
      <body className="min-h-screen bg-slate-50 text-slate-900 antialiased">{children}</body>
    </html>
  );
}
