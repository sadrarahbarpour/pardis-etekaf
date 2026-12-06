import { jsonError, jsonOk } from '@/lib/http';
import {
  listActiveMosquesForServants,
  SUGGESTED_SERVANT_ROLES,
} from '@/modules/servants/service';

export async function GET() {
  try {
    const data = await listActiveMosquesForServants();
    return jsonOk({ ...data, suggestedRoles: SUGGESTED_SERVANT_ROLES });
  } catch (err) {
    return jsonError(err);
  }
}
