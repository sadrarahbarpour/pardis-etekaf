import { jsonError, jsonOk } from '@/lib/http';
import { listPublicActiveSurveys } from '@/modules/surveys/service';

export async function GET() {
  try {
    const surveys = await listPublicActiveSurveys();
    return jsonOk({ surveys });
  } catch (err) {
    return jsonError(err);
  }
}
