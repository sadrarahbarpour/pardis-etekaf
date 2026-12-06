import { jsonError, jsonOk } from '@/lib/http';
import { requireAuth } from '@/modules/auth/guards';
import { approveRegistration } from '@/modules/registrations/service';
import { getSystemSettings } from '@/modules/settings/service';

export async function POST(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireAuth();
    const { id } = await context.params;
    const settings = await getSystemSettings();
    const res = await approveRegistration(id, session, settings.publicBaseUrl);
    return jsonOk(res);
  } catch (err) {
    return jsonError(err);
  }
}
