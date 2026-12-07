import { z } from 'zod';
import { AppError, jsonError, jsonOk } from '@/lib/http';
import { requireAuth } from '@/modules/auth/guards';
import { verifyOrRejectRegistrationPayment } from '@/modules/registrations/service';

const paymentActionSchema = z.object({
  action: z.enum(['VERIFY', 'REJECT']),
  reason: z.string().max(400).optional().nullable(),
});

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireAuth();
    const { id } = await context.params;
    const body = await req.json();
    const parsed = paymentActionSchema.safeParse(body);
    if (!parsed.success) {
      throw new AppError(parsed.error.issues[0]?.message || 'اطلاعات بررسی پرداخت نامعتبر است.');
    }

    const updated = await verifyOrRejectRegistrationPayment(
      id,
      parsed.data.action,
      parsed.data.reason ?? null,
      session
    );
    return jsonOk({ registration: updated });
  } catch (err) {
    return jsonError(err);
  }
}
