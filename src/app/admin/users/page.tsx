'use client';

import { useEffect, useState } from 'react';
import { UserPlus } from 'lucide-react';
import { USER_ROLE_LABELS } from '@/lib/labels';

interface AdminUser {
  id: string;
  fullName: string;
  username: string;
  mobile: string | null;
  role: 'SUPER_ADMIN' | 'MOSQUE_ADMIN';
  isActive: boolean;
  mosques: Array<{ mosqueId: string; mosqueName: string }>;
}

export default function AdminUsersPage() {
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [mosques, setMosques] = useState<Array<{ id: string; name: string }>>([]);
  const [fullName, setFullName] = useState('');
  const [username, setUsername] = useState('');
  const [mobile, setMobile] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<'MOSQUE_ADMIN' | 'SUPER_ADMIN'>('MOSQUE_ADMIN');
  const [mosqueId, setMosqueId] = useState('');
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  async function load() {
    const [uRes, mRes] = await Promise.all([fetch('/api/admin/users'), fetch('/api/admin/mosques')]);
    const [uJson, mJson] = await Promise.all([uRes.json(), mRes.json()]);
    if (uJson.ok) setUsers(uJson.data.users);
    if (mJson.ok) {
      setMosques(mJson.data.mosques);
      if (!mosqueId && mJson.data.mosques[0]) setMosqueId(mJson.data.mosques[0].id);
    }
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setMsg('');
    setErr('');
    const res = await fetch('/api/admin/users', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fullName,
        username,
        mobile: mobile || null,
        password,
        role,
        mosqueId: role === 'MOSQUE_ADMIN' ? mosqueId : null,
      }),
    });
    const json = await res.json();
    if (!json.ok) {
      setErr(json.error || 'خطا در ایجاد مدیر.');
      return;
    }
    setFullName('');
    setUsername('');
    setMobile('');
    setPassword('');
    setMsg('حساب مدیر جدید با موفقیت ساخته شد.');
    await load();
  }

  async function toggleUserActive(u: AdminUser) {
    const res = await fetch(`/api/admin/users/${u.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ isActive: !u.isActive }),
    });
    if (res.ok) await load();
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900">مدیریت مدیران سامانه و مساجد</h1>
        <p className="mt-1 text-sm text-slate-600">
          هر مسجد در هر زمان حداکثر می‌تواند ۲ مدیر فعال داشته باشد.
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

      <section className="rounded-2xl border border-slate-200 bg-white p-5">
        <h2 className="mb-4 flex items-center gap-2 text-base font-bold">
          <UserPlus className="h-5 w-5 text-emerald-800" aria-hidden="true" />
          <span>تعریف مدیر جدید</span>
        </h2>
        <form onSubmit={handleCreate} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <input
            required
            placeholder="نام و نام خانوادگی"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            className="min-h-11 rounded-xl border border-slate-300 px-3 text-sm"
          />
          <input
            required
            dir="ltr"
            placeholder="نام کاربری (انگلیسی)"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            className="min-h-11 rounded-xl border border-slate-300 px-3 text-left text-sm"
          />
          <input
            dir="ltr"
            placeholder="شماره همراه (اختیاری)"
            value={mobile}
            onChange={(e) => setMobile(e.target.value)}
            className="min-h-11 rounded-xl border border-slate-300 px-3 text-left text-sm"
          />
          <input
            required
            type="password"
            dir="ltr"
            placeholder="رمز عبور (حداقل ۸ کاراکتر)"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="min-h-11 rounded-xl border border-slate-300 px-3 text-left text-sm"
          />
          <select
            value={role}
            onChange={(e) => setRole(e.target.value as 'MOSQUE_ADMIN' | 'SUPER_ADMIN')}
            className="min-h-11 rounded-xl border border-slate-300 bg-white px-3 text-sm"
          >
            <option value="MOSQUE_ADMIN">مدیر مسجد</option>
            <option value="SUPER_ADMIN">مدیر اصلی شهرستان</option>
          </select>

          {role === 'MOSQUE_ADMIN' ? (
            <select
              value={mosqueId}
              onChange={(e) => setMosqueId(e.target.value)}
              className="min-h-11 rounded-xl border border-slate-300 bg-white px-3 text-sm"
            >
              {mosques.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </select>
          ) : null}

          <button
            type="submit"
            className="min-h-11 rounded-xl bg-emerald-800 px-5 text-sm font-bold text-white hover:bg-emerald-900"
          >
            ثبت مدیر
          </button>
        </form>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-5">
        <div tabIndex={0} role="region" aria-label="فهرست مدیران" className="table-wrapper">
          <table className="w-full text-right text-sm">
            <thead className="border-b border-slate-200 text-xs text-slate-500">
              <tr>
                <th className="py-2.5 pl-3">نام</th>
                <th className="py-2.5 px-3">نام کاربری</th>
                <th className="py-2.5 px-3">نقش</th>
                <th className="py-2.5 px-3">مسجد</th>
                <th className="py-2.5 pr-3">وضعیت</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {users.map((u) => (
                <tr key={u.id}>
                  <td className="py-3 pl-3 font-bold">{u.fullName}</td>
                  <td className="py-3 px-3 font-mono text-xs" dir="ltr">
                    {u.username}
                  </td>
                  <td className="py-3 px-3 text-xs">{USER_ROLE_LABELS[u.role]}</td>
                  <td className="py-3 px-3 text-xs">
                    {u.mosques.map((m) => m.mosqueName).join('، ') || 'کل شهرستان'}
                  </td>
                  <td className="py-3 pr-3">
                    <button
                      type="button"
                      onClick={() => toggleUserActive(u)}
                      className={`min-h-9 rounded-lg px-3 text-xs font-semibold ${
                        u.isActive
                          ? 'bg-emerald-100 text-emerald-900'
                          : 'bg-slate-200 text-slate-700'
                      }`}
                    >
                      {u.isActive ? 'فعال' : 'غیرفعال'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
