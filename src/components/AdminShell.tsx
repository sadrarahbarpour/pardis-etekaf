'use client';

import { useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  BarChart3,
  Building2,
  CalendarRange,
  ClipboardCheck,
  ClipboardList,
  CreditCard,
  FileText,
  HandHeart,
  History,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  Palette,
  Settings,
  Users,
  X,
} from 'lucide-react';
import type { SessionContext } from '@/modules/auth/session';
import { USER_ROLE_LABELS } from '@/lib/labels';

export function AdminShell({
  session,
  children,
}: {
  session: SessionContext;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [drawerOpen, setDrawerOpen] = useState(false);

  const navItems = [
    { href: '/admin', label: 'داشبورد', icon: LayoutDashboard, superOnly: false },
    { href: '/admin/registrations', label: 'ثبت‌نام‌ها', icon: ClipboardList, superOnly: false },
    { href: '/admin/servants', label: 'خادمین', icon: HandHeart, superOnly: false },
    { href: '/admin/cards', label: 'کارت‌های صادرشده', icon: CreditCard, superOnly: false },
    { href: '/admin/certificates', label: 'گواهی حضور مدارس', icon: FileText, superOnly: false },
    { href: '/admin/surveys', label: 'نظرسنجی‌ها', icon: ClipboardCheck, superOnly: false },
    { href: '/admin/reports', label: 'گزارش‌ها و خروجی', icon: BarChart3, superOnly: false },
    { href: '/admin/sms', label: 'پیامک‌ها', icon: MessageSquare, superOnly: false },
    { href: '/admin/mosques', label: 'مساجد و برنامه‌ها', icon: Building2, superOnly: false },
    { href: '/admin/cycles', label: 'دوره‌های اعتکاف', icon: CalendarRange, superOnly: true },
    { href: '/admin/cards/templates', label: 'قالب کارت‌ها', icon: Palette, superOnly: true },
    { href: '/admin/users', label: 'مدیران سامانه', icon: Users, superOnly: true },
    { href: '/admin/settings', label: 'تنظیمات و فازها', icon: Settings, superOnly: true },
    { href: '/admin/audit', label: 'سوابق تغییرات', icon: History, superOnly: true },
  ].filter((item) => !item.superOnly || session.role === 'SUPER_ADMIN');

  async function handleLogout() {
    await fetch('/api/auth/logout', { method: 'POST' });
    router.push('/login');
    router.refresh();
  }

  return (
    <div className="min-h-screen bg-slate-50 lg:flex">
      {/* نوار بالای موبایل */}
      <header className="flex items-center justify-between border-b border-slate-200 bg-white px-4 py-3 lg:hidden">
        <button
          type="button"
          onClick={() => setDrawerOpen(true)}
          aria-label="باز کردن منو"
          className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-slate-200 text-slate-700"
        >
          <Menu className="h-5 w-5" aria-hidden="true" />
        </button>
        <span className="text-sm font-bold text-emerald-900">پنل مدیریت اعتکاف پردیس</span>
        <button
          type="button"
          onClick={handleLogout}
          aria-label="خروج"
          className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-slate-200 text-red-700"
        >
          <LogOut className="h-5 w-5" aria-hidden="true" />
        </button>
      </header>

      {/* منوی کناری */}
      <aside
        className={`fixed inset-y-0 right-0 z-40 flex w-72 flex-col border-l border-slate-200 bg-white transition-transform lg:static lg:translate-x-0 ${
          drawerOpen ? 'translate-x-0' : 'translate-x-full'
        }`}
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <div>
            <p className="text-sm font-extrabold text-emerald-900">سامانه اعتکاف پردیس</p>
            <p className="mt-0.5 text-xs text-slate-500">{USER_ROLE_LABELS[session.role]}</p>
          </div>
          <button
            type="button"
            onClick={() => setDrawerOpen(false)}
            aria-label="بستن منو"
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-slate-500 lg:hidden"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="border-b border-slate-100 bg-slate-50 px-5 py-3 text-xs">
          <p className="font-bold text-slate-900">{session.fullName}</p>
          {session.role === 'MOSQUE_ADMIN' ? (
            <p className="mt-0.5 text-emerald-800">
              {session.mosques.map((m) => m.name).join('، ') || 'بدون مسجد منتسب'}
            </p>
          ) : null}
        </div>

        <nav aria-label="منوی پنل مدیریت" className="flex-1 space-y-1 overflow-y-auto p-3">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active =
              item.href === '/admin'
                ? pathname === '/admin'
                : pathname === item.href ||
                  (item.href !== '/admin/cards' && pathname.startsWith(item.href));
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setDrawerOpen(false)}
                className={`flex min-h-11 items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition ${
                  active
                    ? 'bg-emerald-800 text-white shadow-xs'
                    : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-slate-200 p-3">
          <Link
            href="/"
            className="mb-2 flex min-h-10 items-center justify-center rounded-xl border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            مشاهده سایت عمومی
          </Link>
          <button
            type="button"
            onClick={handleLogout}
            className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-red-50 px-3 text-sm font-semibold text-red-800 hover:bg-red-100"
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
            <span>خروج از حساب</span>
          </button>
        </div>
      </aside>

      {drawerOpen ? (
        <div
          aria-hidden="true"
          onClick={() => setDrawerOpen(false)}
          className="fixed inset-0 z-30 bg-slate-900/40 lg:hidden"
        />
      ) : null}

      <main className="min-w-0 flex-1 p-4 sm:p-6 lg:p-8">{children}</main>
    </div>
  );
}
