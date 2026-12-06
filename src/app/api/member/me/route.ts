import { jsonError, jsonOk } from '@/lib/http';
import { getCurrentMemberSession } from '@/modules/members/service';

export async function GET() {
  try {
    const member = await getCurrentMemberSession();
    return jsonOk({ member });
  } catch (err) {
    return jsonError(err);
  }
}
