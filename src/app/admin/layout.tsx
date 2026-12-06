import { redirect } from 'next/navigation';
import { AdminShell } from '@/components/AdminShell';
import { getCurrentSession } from '@/modules/auth/session';

export const dynamic = 'force-dynamic';

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const session = await getCurrentSession();
  if (!session) {
    redirect('/login');
  }
  return <AdminShell session={session}>{children}</AdminShell>;
}
