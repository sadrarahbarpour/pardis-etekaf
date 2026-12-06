import { jsonError, jsonOk } from '@/lib/http';
import { requireAuth } from '@/modules/auth/guards';

export async function GET() {
  try {
    const session = await requireAuth();
    return jsonOk({ user: session });
  } catch (err) {
    return jsonError(err);
  }
}
