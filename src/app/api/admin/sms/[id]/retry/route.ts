import { jsonError, jsonOk } from '@/lib/http';
import { requireAuth } from '@/modules/auth/guards';
import { retrySmsLog } from '@/modules/sms';

export async function POST(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireAuth();
    const { id } = await context.params;
    const log = await retrySmsLog(id, session);
    return jsonOk({ log });
  } catch (err) {
    return jsonError(err);
  }
}
