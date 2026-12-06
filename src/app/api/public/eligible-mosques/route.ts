import { z } from 'zod';
import { AppError, jsonError, jsonOk } from '@/lib/http';
import { getEligibleMosquesForApplicant } from '@/modules/registrations/service';

const querySchema = z.object({
  gender: z.enum(['MALE', 'FEMALE']),
  birthDateJalali: z.string().min(8),
});

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = querySchema.safeParse(body);
    if (!parsed.success) {
      throw new AppError('جنسیت و تاریخ تولد دقیق باید وارد شوند.');
    }
    const result = await getEligibleMosquesForApplicant(parsed.data);
    return jsonOk(result);
  } catch (err) {
    return jsonError(err);
  }
}
