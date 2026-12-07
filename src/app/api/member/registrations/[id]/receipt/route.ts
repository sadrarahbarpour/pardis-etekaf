import { z } from 'zod';
import { AppError, jsonError, jsonOk } from '@/lib/http';
import { requireMemberAuth } from '@/modules/members/service';
import { resubmitMemberPaymentReceipt } from '@/modules/registrations/service';

const receiptSchema = z.object({
  paymentReceiptData: z.string().min(30, 'تصویر رسید معتبر نیست.'),
  paymentReference: z.string().max(60).optional().nullable(),
});

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const member = await requireMemberAuth();
    const { id } = await context.params;
    const body = await req.json();
    const parsed = receiptSchema.safeParse(body);
    if (!parsed.success) {
      throw new AppError(parsed.error.issues[0]?.message || 'اطلاعات رسید معتبر نیست.');
    }

    const updated = await resubmitMemberPaymentReceipt(
      id,
      member.memberId,
      parsed.data.paymentReceiptData,
      parsed.data.paymentReference
    );
    return jsonOk({ registration: updated });
  } catch (err) {
    return jsonError(err);
  }
}
