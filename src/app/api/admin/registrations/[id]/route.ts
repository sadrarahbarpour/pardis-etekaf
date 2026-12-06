import { z } from 'zod';
import { AppError, jsonError, jsonOk } from '@/lib/http';
import { requireAuth } from '@/modules/auth/guards';
import {
  softDeleteRegistration,
  updateRegistrationByAdmin,
} from '@/modules/registrations/service';

const updateRegSchema = z.object({
  firstName: z.string().min(2).optional(),
  lastName: z.string().min(2).optional(),
  mobile: z.string().min(10).optional(),
  parentMobile: z.string().optional().nullable(),
  phaseId: z.string().uuid().optional(),
  extraInfo: z.record(z.unknown()).optional(),
});

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireAuth();
    const { id } = await context.params;
    const body = await req.json();
    const parsed = updateRegSchema.safeParse(body);
    if (!parsed.success) {
      throw new AppError(parsed.error.issues[0]?.message || 'اطلاعات واردشده معتبر نیست.');
    }

    const updated = await updateRegistrationByAdmin(id, parsed.data, session);
    return jsonOk({ registration: updated });
  } catch (err) {
    return jsonError(err);
  }
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireAuth();
    const { id } = await context.params;
    const deleted = await softDeleteRegistration(id, session);
    return jsonOk({ registration: deleted });
  } catch (err) {
    return jsonError(err);
  }
}
