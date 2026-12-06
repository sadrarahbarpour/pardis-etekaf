import { z } from 'zod';
import { AppError, jsonError, jsonOk } from '@/lib/http';
import { requireAuth } from '@/modules/auth/guards';
import { toggleAttendanceConfirmation } from '@/modules/certificates/service';

const schemaBody = z.object({ confirmed: z.boolean() });

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireAuth();
    const { id } = await context.params;
    const body = await req.json();
    const parsed = schemaBody.safeParse(body);
    if (!parsed.success) throw new AppError('ورودی نامعتبر است.');
    const registration = await toggleAttendanceConfirmation(id, parsed.data.confirmed, session);
    return jsonOk({ registration });
  } catch (err) {
    return jsonError(err);
  }
}
