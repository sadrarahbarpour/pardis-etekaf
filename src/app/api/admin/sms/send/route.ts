import { z } from 'zod';
import { AppError, jsonError, jsonOk } from '@/lib/http';
import { requireAuth } from '@/modules/auth/guards';
import { getActiveCycle } from '@/modules/cycles/service';
import { sendBulkSmsAnnouncement } from '@/modules/sms';

const sendSchema = z.object({
  cycleId: z.string().uuid().optional(),
  mosqueId: z.string().uuid().optional().nullable(),
  audience: z.enum(['APPROVED_MOTAKAF', 'ALL_MOTAKAF', 'APPROVED_SERVANTS']),
  messageBody: z.string().min(5, 'متن پیامک باید حداقل ۵ کاراکتر باشد.'),
});

export async function POST(req: Request) {
  try {
    const session = await requireAuth();
    const body = await req.json();
    const parsed = sendSchema.safeParse(body);
    if (!parsed.success) {
      throw new AppError(parsed.error.issues[0]?.message || 'اطلاعات ارسال نامعتبر است.');
    }

    let cycleId = parsed.data.cycleId;
    if (!cycleId) {
      const active = await getActiveCycle();
      if (!active) throw new AppError('هیچ دوره فعالی یافت نشد.');
      cycleId = active.id;
    }

    const res = await sendBulkSmsAnnouncement(session, {
      ...parsed.data,
      cycleId,
    });
    return jsonOk(res);
  } catch (err) {
    return jsonError(err);
  }
}
