import { z } from 'zod';
import { AppError, jsonError, jsonOk } from '@/lib/http';
import { requireAuth, requireSuperAdmin } from '@/modules/auth/guards';
import { logAudit } from '@/modules/auth/audit';
import { updateCycleMosque } from '@/modules/mosques/service';

const updateSchema = z.object({
  programType: z
    .enum([
      'PUBLIC_MEN',
      'PUBLIC_WOMEN',
      'MOTHER_CHILD',
      'FATHER_CHILD',
      'STUDENT_BOYS',
      'STUDENT_GIRLS',
    ])
    .optional(),
  titleSuffix: z.string().optional().nullable(),
  acceptedGender: z.enum(['MALE', 'FEMALE', 'BOTH']).optional(),
  minAge: z.number().int().min(1).max(100).optional(),
  maxAge: z.number().int().min(1).max(120).optional(),
  capacity: z.number().int().min(0).optional(),
  feeToman: z.number().int().min(0).optional(),
  description: z.string().optional().nullable(),
  isActive: z.boolean().optional(),
});

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireAuth();
    // تغییر ظرفیت، هزینه و شرایط برنامه در این مرحله برای مدیر اصلی مجاز است
    requireSuperAdmin(session);
    const { id } = await context.params;
    const body = await req.json();
    const parsed = updateSchema.safeParse(body);
    if (!parsed.success) {
      throw new AppError(parsed.error.issues[0]?.message || 'اطلاعات نامعتبر است.');
    }

    const updated = await updateCycleMosque(id, parsed.data, session);
    await logAudit({
      session,
      mosqueId: updated.mosqueId,
      action: 'CYCLE_MOSQUE_UPDATED',
      entityType: 'cycle_mosque',
      entityId: id,
      afterData: {
        capacity: updated.capacity,
        feeToman: updated.feeToman,
        minAge: updated.minAge,
        maxAge: updated.maxAge,
        isActive: updated.isActive,
      },
    });
    return jsonOk({ item: updated });
  } catch (err) {
    return jsonError(err);
  }
}
