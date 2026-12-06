import { z } from 'zod';
import { AppError, jsonError, jsonOk } from '@/lib/http';
import { requireAuth } from '@/modules/auth/guards';
import { updateSurveyStatus } from '@/modules/surveys/service';

const statusSchema = z.object({
  status: z.enum(['DRAFT', 'ACTIVE', 'CLOSED']),
});

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireAuth();
    const { id } = await context.params;
    const body = await req.json();
    const parsed = statusSchema.safeParse(body);
    if (!parsed.success) {
      throw new AppError('وضعیت نامعتبر است.');
    }
    const survey = await updateSurveyStatus(session, id, parsed.data.status);
    return jsonOk({ survey });
  } catch (err) {
    return jsonError(err);
  }
}
