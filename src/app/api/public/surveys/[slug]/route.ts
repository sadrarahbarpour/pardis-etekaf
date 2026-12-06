import { AppError, jsonError, jsonOk } from '@/lib/http';
import { getPublicSurveyBySlug } from '@/modules/surveys/service';

export async function GET(
  _req: Request,
  context: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await context.params;
    const data = await getPublicSurveyBySlug(slug);
    if (!data) {
      throw new AppError('نظرسنجی مورد نظر یافت نشد.', 404, 'NOT_FOUND');
    }
    return jsonOk(data);
  } catch (err) {
    return jsonError(err);
  }
}
