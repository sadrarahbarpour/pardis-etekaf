import { cookies } from 'next/headers';
import { jsonError, jsonOk } from '@/lib/http';
import {
  clearMemberSessionCookie,
  MEMBER_SESSION_COOKIE_NAME,
  revokeMemberSessionByToken,
} from '@/modules/members/service';

export async function POST() {
  try {
    const cookieStore = await cookies();
    const rawToken = cookieStore.get(MEMBER_SESSION_COOKIE_NAME)?.value;
    if (rawToken) {
      await revokeMemberSessionByToken(rawToken);
    }
    await clearMemberSessionCookie();
    return jsonOk({ loggedOut: true });
  } catch (err) {
    return jsonError(err);
  }
}
