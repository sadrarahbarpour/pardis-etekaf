import { jsonError, jsonOk } from '@/lib/http';
import {
  listMemberRegistrations,
  listMemberServantRequests,
  requireMemberAuth,
} from '@/modules/members/service';

export async function GET() {
  try {
    const member = await requireMemberAuth();
    const [registrations, servantRequests] = await Promise.all([
      listMemberRegistrations(member.memberId),
      listMemberServantRequests(member.mobile),
    ]);
    return jsonOk({ member, registrations, servantRequests });
  } catch (err) {
    return jsonError(err);
  }
}
