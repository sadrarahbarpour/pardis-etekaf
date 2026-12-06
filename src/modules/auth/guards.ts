import { AppError } from '@/lib/http';
import { getCurrentSession, type SessionContext } from './session';

export async function requireAuth(): Promise<SessionContext> {
  const session = await getCurrentSession();
  if (!session) {
    throw new AppError('لطفاً ابتدا وارد پنل مدیریت شوید.', 401, 'UNAUTHORIZED');
  }
  return session;
}

export function requireSuperAdmin(session: SessionContext): void {
  if (session.role !== 'SUPER_ADMIN') {
    throw new AppError(
      'این بخش فقط در دسترس مدیر اصلی شهرستان است.',
      403,
      'FORBIDDEN_SUPER_ADMIN_ONLY'
    );
  }
}

export function getAuthorizedMosqueIds(session: SessionContext): string[] | null {
  if (session.role === 'SUPER_ADMIN') {
    return null; // دسترسی به تمام مساجد
  }
  return session.mosqueIds;
}

export function assertMosqueAccess(session: SessionContext, mosqueId: string): void {
  if (session.role === 'SUPER_ADMIN') return;
  if (!session.mosqueIds.includes(mosqueId)) {
    throw new AppError(
      'شما مجوز دسترسی به اطلاعات این مسجد را ندارید.',
      403,
      'FORBIDDEN_MOSQUE_ACCESS'
    );
  }
}
