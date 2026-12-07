import { z } from 'zod';
import { AppError, jsonError, jsonOk } from '@/lib/http';
import { requireAuth, requireSuperAdmin } from '@/modules/auth/guards';
import { logAudit } from '@/modules/auth/audit';
import { deleteMosque, updateMosque } from '@/modules/mosques/service';

const updateMosqueSchema = z.object({
  name: z.string().min(2).optional(),
  address: z.string().min(4).optional(),
  phone: z.string().optional().nullable(),
  isActive: z.boolean().optional(),
});

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireAuth();
    requireSuperAdmin(session);
    const { id } = await context.params;
    const body = await req.json();
    const parsed = updateMosqueSchema.safeParse(body);
    if (!parsed.success) {
      throw new AppError(parsed.error.issues[0]?.message || 'اطلاعات نامعتبر است.');
    }

    const mosque = await updateMosque(id, parsed.data);
    await logAudit({
      session,
      mosqueId: id,
      action: 'MOSQUE_UPDATED',
      entityType: 'mosque',
      entityId: id,
      afterData: { name: mosque.name, isActive: mosque.isActive },
    });
    return jsonOk({ mosque });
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
    const deleted = await deleteMosque(id);
    await logAudit({
      session,
      mosqueId: id,
      action: 'MOSQUE_DELETED',
      entityType: 'mosque',
      entityId: id,
      beforeData: { name: deleted.name },
    });
    return jsonOk({ deletedId: id });
  } catch (err) {
    return jsonError(err);
  }
}
