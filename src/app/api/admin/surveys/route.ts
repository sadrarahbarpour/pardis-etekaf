import { z } from 'zod';
import { AppError, jsonError, jsonOk } from '@/lib/http';
import { requireAuth } from '@/modules/auth/guards';
import { createSurvey, listSurveysForAdmin } from '@/modules/surveys/service';

const createSurveySchema = z.object({
  cycleId: z.string().uuid().optional(),
  scope: z.enum(['MOSQUE_ONLY', 'COUNTY_WIDE']),
  ownerMosqueId: z.string().uuid().optional().nullable(),
  title: z.string().min(2, 'عنوان نظرسنجی الزامی است.'),
  description: z.string().optional().nullable(),
  targetDay: z.string().optional().nullable(),
  isMandatory: z.boolean().optional(),
  isAnonymous: z.boolean().optional(),
  allowMultipleResponses: z.boolean().optional(),
  startsAtJalali: z.string().min(8),
  startsTime: z.string().optional(),
  endsAtJalali: z.string().min(8),
  endsTime: z.string().optional(),
  targetConfig: z
    .object({
      targetAllMosques: z.boolean().optional(),
      mosqueIds: z.array(z.string().uuid()).optional(),
      gender: z.enum(['ALL', 'MALE', 'FEMALE']).optional(),
    })
    .optional(),
  questions: z
    .array(
      z.object({
        questionText: z.string().min(2),
        questionType: z.enum(['SINGLE_CHOICE', 'MULTI_CHOICE', 'RATING', 'TEXT']),
        options: z.array(z.string()).optional(),
        isRequired: z.boolean().optional(),
      })
    )
    .min(1, 'حداقل یک پرسش لازم است.'),
});

export async function GET(req: Request) {
  try {
    const session = await requireAuth();
    const url = new URL(req.url);
    const cycleId = url.searchParams.get('cycleId') || undefined;
    const surveys = await listSurveysForAdmin(session, cycleId);
    return jsonOk({ surveys });
  } catch (err) {
    return jsonError(err);
  }
}

export async function POST(req: Request) {
  try {
    const session = await requireAuth();
    const body = await req.json();
    const parsed = createSurveySchema.safeParse(body);
    if (!parsed.success) {
      throw new AppError(parsed.error.issues[0]?.message || 'اطلاعات نظرسنجی معتبر نیست.');
    }
    const created = await createSurvey(session, parsed.data);
    return jsonOk(created, 201);
  } catch (err) {
    return jsonError(err);
  }
}
