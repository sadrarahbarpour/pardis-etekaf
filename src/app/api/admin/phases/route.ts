import { z } from 'zod';
import { AppError, jsonError, jsonOk } from '@/lib/http';
import { requireAuth, requireSuperAdmin } from '@/modules/auth/guards';
import { createPardisPhase, listPardisPhases } from '@/modules/settings/service';

const createPhaseSchema = z.object({
  name: z.string().min(2, 'عنوان فاز الزامی است.'),
  sortOrder: z.number().int().optional(),
});

export async function GET() {
  try {
    await requireAuth();
    const phases = await listPardisPhases(false);
    return jsonOk({ phases });
  } catch (err) {
    return jsonError(err);
  }
}

export async function POST(req: Request) {
  try {
    const session = await requireAuth();
    requireSuperAdmin(session);
    const body = await req.json();
    const parsed = createPhaseSchema.safeParse(body);
    if (!parsed.success) {
      throw new AppError(parsed.error.issues[0]?.message || 'اطلاعات فاز نامعتبر است.');
    }
    const phase = await createPardisPhase(parsed.data);
    return jsonOk({ phase }, 201);
  } catch (err) {
    return jsonError(err);
  }
}
