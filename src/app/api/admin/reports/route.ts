import { jsonError, jsonOk } from '@/lib/http';
import { requireAuth } from '@/modules/auth/guards';
import { getComprehensiveReport } from '@/modules/reports/service';

export async function GET(req: Request) {
  try {
    const session = await requireAuth();
    const url = new URL(req.url);
    const cycleId = url.searchParams.get('cycleId') || undefined;
    const mosqueId = url.searchParams.get('mosqueId') || undefined;

    const report = await getComprehensiveReport(session, { cycleId, mosqueId });
    return jsonOk(report);
  } catch (err) {
    return jsonError(err);
  }
}
