import { z } from 'zod';
import { AppError, jsonError, jsonOk } from '@/lib/http';
import { requireAuth, requireSuperAdmin } from '@/modules/auth/guards';
import { updatePardisPhase } from '@/modules/settings/service';

const updatePhaseSchema = z.object({
  name: z.string().min(2).optional(),
  sortOrder: z.number().int().optional(),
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
    const parsed = updatePhaseSchema.safeParse(body);
    if (!parsed.success) {
      throw new AppError(parsed.error.issues[0]?.message || 'اطلاعات نامعتبر است.');
    }
    const phase = await updatePardisPhase(id, parsed.data);
    return jsonOk({ phase });
  } catch (err) {
    return jsonError(err);
  }
}
