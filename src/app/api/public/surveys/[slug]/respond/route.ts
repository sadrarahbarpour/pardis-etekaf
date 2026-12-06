import { z } from 'zod';
import { AppError, jsonError, jsonOk } from '@/lib/http';
import { submitSurveyResponse } from '@/modules/surveys/service';

const respondSchema = z.object({
  nationalCode: z.string().min(10, 'کد ملی الزامی است.'),
  mobile: z.string().min(10, 'شماره همراه الزامی است.'),
  answers: z.array(
    z.object({
      questionId: z.string().uuid(),
      selectedOptions: z.array(z.string()).optional(),
      ratingValue: z.number().int().min(1).max(5).optional().nullable(),
      textValue: z.string().optional().nullable(),
    })
  ),
});

export async function POST(
  req: Request,
  context: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await context.params;
    const body = await req.json();
    const parsed = respondSchema.safeParse(body);
    if (!parsed.success) {
      throw new AppError(parsed.error.issues[0]?.message || 'پاسخ‌های فرم کامل نیست.');
    }
    const res = await submitSurveyResponse(slug, parsed.data);
    return jsonOk(res, 201);
  } catch (err) {
    return jsonError(err);
  }
}
