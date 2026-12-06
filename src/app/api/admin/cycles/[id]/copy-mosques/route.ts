import { z } from 'zod';
import { AppError, jsonError, jsonOk } from '@/lib/http';
import { requireAuth, requireSuperAdmin } from '@/modules/auth/guards';
import { logAudit } from '@/modules/auth/audit';
import { copyCycleMosquesFromCycle } from '@/modules/cycles/service';

const copySchema = z.object({
  sourceCycleId: z.string().uuid('شناسه دوره مبدأ معتبر نیست.'),
});

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireAuth();
    requireSuperAdmin(session);
    const { id } = await context.params;
    const body = await req.json();
    const parsed = copySchema.safeParse(body);
    if (!parsed.success) {
      throw new AppError(parsed.error.issues[0]?.message || 'ورودی نامعتبر است.');
    }

    const res = await copyCycleMosquesFromCycle(id, parsed.data.sourceCycleId);
    await logAudit({
      session,
      action: 'CYCLE_MOSQUES_COPIED',
      entityType: 'cycle',
      entityId: id,
      afterData: { sourceCycleId: parsed.data.sourceCycleId, copiedCount: res.copiedCount },
    });
    return jsonOk(res);
  } catch (err) {
    return jsonError(err);
  }
}
