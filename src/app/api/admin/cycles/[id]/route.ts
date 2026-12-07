import { z } from 'zod';
import { AppError, jsonError, jsonOk } from '@/lib/http';
import { requireAuth, requireSuperAdmin } from '@/modules/auth/guards';
import { logAudit } from '@/modules/auth/audit';
import { deleteCycle, getCycleById, updateCycle } from '@/modules/cycles/service';

const updateCycleSchema = z.object({
  title: z.string().min(2).optional(),
  jalaliYear: z.number().int().min(1390).max(1499).optional(),
  startDateJalali: z.string().min(8).optional(),
  endDateJalali: z.string().min(8).optional(),
  registrationStartsAtJalali: z.string().min(8).optional(),
  registrationStartsTime: z.string().optional(),
  registrationEndsAtJalali: z.string().min(8).optional(),
  registrationEndsTime: z.string().optional(),
  isActive: z.boolean().optional(),
  isArchived: z.boolean().optional(),
  description: z.string().optional().nullable(),
});

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireAuth();
    requireSuperAdmin(session);
    const { id } = await context.params;
    const before = await getCycleById(id);

    const body = await req.json();
    const parsed = updateCycleSchema.safeParse(body);
    if (!parsed.success) {
      throw new AppError(parsed.error.issues[0]?.message || 'اطلاعات نامعتبر است.');
    }

    const cycle = await updateCycle(id, parsed.data);
    await logAudit({
      session,
      action: 'CYCLE_UPDATED',
      entityType: 'cycle',
      entityId: id,
      beforeData: before ? { title: before.title, isActive: before.isActive } : null,
      afterData: { title: cycle.title, isActive: cycle.isActive, isArchived: cycle.isArchived },
    });

    return jsonOk({ cycle });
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
    requireSuperAdmin(session);
    const { id } = await context.params;
    const deleted = await deleteCycle(id);
    await logAudit({
      session,
      action: 'CYCLE_DELETED',
      entityType: 'cycle',
      entityId: id,
      beforeData: { title: deleted.title, jalaliYear: deleted.jalaliYear },
    });
    return jsonOk({ deletedId: id });
  } catch (err) {
    return jsonError(err);
  }
}
