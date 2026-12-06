import { cookies } from 'next/headers';
import { jsonError, jsonOk } from '@/lib/http';
import {
  SESSION_COOKIE_NAME,
  clearSessionCookie,
  getCurrentSession,
  revokeSessionByToken,
} from '@/modules/auth/session';
import { logAudit } from '@/modules/auth/audit';

export async function POST() {
  try {
    const session = await getCurrentSession();
    const cookieStore = await cookies();
    const rawToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;
    if (rawToken) {
      await revokeSessionByToken(rawToken);
    }
    await clearSessionCookie();
    if (session) {
      await logAudit({
        session,
        action: 'AUTH_LOGOUT',
        entityType: 'user',
        entityId: session.userId,
      });
    }
    return jsonOk({ loggedOut: true });
  } catch (err) {
    return jsonError(err);
  }
}
