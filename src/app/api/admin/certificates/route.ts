import { jsonError, jsonOk } from '@/lib/http';
import { requireAuth } from '@/modules/auth/guards';
import { listEligibleRegistrationsForCertificates } from '@/modules/certificates/service';
import { getSystemSettings } from '@/modules/settings/service';

export async function GET(req: Request) {
  try {
    const session = await requireAuth();
    const url = new URL(req.url);
    const cycleId = url.searchParams.get('cycleId') || undefined;
    const [items, settings] = await Promise.all([
      listEligibleRegistrationsForCertificates(session, cycleId),
      getSystemSettings(),
    ]);
    return jsonOk({
      items,
      certificateRequireAttendance: settings.certificateRequireAttendance,
    });
  } catch (err) {
    return jsonError(err);
  }
}
