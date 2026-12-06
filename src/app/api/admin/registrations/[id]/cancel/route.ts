import { z } from 'zod';
import { AppError, jsonError, jsonOk } from '@/lib/http';
import { requireAuth } from '@/modules/auth/guards';
import { rejectOrCancelRegistration } from '@/modules/registrations/service';

const reasonSchema = z.object({
  reason: z.string().optional().nullable(),
});

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireAuth();
    const { id } = await context.params;
    const body = await req.json().catch(() => ({}));
    const parsed = reasonSchema.safeParse(body);
    if (!parsed.success) {
      throw new AppError('ورودی نامعتبر است.');
    }

    const registration = await rejectOrCancelRegistration(
      id,
      'CANCELLED',
      parsed.data.reason ?? null,
      session
    );
    return jsonOk({ registration });
  } catch (err) {
    return jsonError(err);
  }
}
