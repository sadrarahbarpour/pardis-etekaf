import { z } from 'zod';
import { AppError, jsonError, jsonOk } from '@/lib/http';
import { requireAuth, requireSuperAdmin } from '@/modules/auth/guards';
import { logAudit } from '@/modules/auth/audit';
import { updateAdminUser } from '@/modules/users/service';

const updateUserSchema = z.object({
  fullName: z.string().min(2).optional(),
  mobile: z.string().optional().nullable(),
  password: z.string().min(8).optional().or(z.literal('')),
  isActive: z.boolean().optional(),
  mosqueId: z.string().uuid().optional().nullable(),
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
    const parsed = updateUserSchema.safeParse(body);
    if (!parsed.success) {
      throw new AppError(parsed.error.issues[0]?.message || 'اطلاعات نامعتبر است.');
    }

    const updated = await updateAdminUser(id, parsed.data);
    await logAudit({
      session,
      mosqueId: parsed.data.mosqueId ?? null,
      action: 'ADMIN_USER_UPDATED',
      entityType: 'user',
      entityId: id,
      afterData: {
        fullName: updated.fullName,
        isActive: updated.isActive,
        mosqueId: parsed.data.mosqueId ?? null,
      },
    });

    return jsonOk({ user: updated });
  } catch (err) {
    return jsonError(err);
  }
}
