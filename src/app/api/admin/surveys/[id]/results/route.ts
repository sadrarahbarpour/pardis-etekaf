import { jsonError, jsonOk } from '@/lib/http';
import { requireAuth } from '@/modules/auth/guards';
import { getSurveyResultsForAdmin } from '@/modules/surveys/service';

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireAuth();
    const { id } = await context.params;
    const results = await getSurveyResultsForAdmin(session, id);
    return jsonOk(results);
  } catch (err) {
    return jsonError(err);
  }
}
