import { z } from 'zod';
import { AppError, jsonError, jsonOk } from '@/lib/http';
import { requireAuth, requireSuperAdmin } from '@/modules/auth/guards';
import { logAudit } from '@/modules/auth/audit';
import { createCycle, listCycles } from '@/modules/cycles/service';

const createCycleSchema = z.object({
  title: z.string().min(2, 'عنوان دوره الزامی است.'),
  jalaliYear: z.number().int().min(1390).max(1499),
  startDateJalali: z.string().min(8),
  endDateJalali: z.string().min(8),
  registrationStartsAtJalali: z.string().min(8),
  registrationStartsTime: z.string().optional(),
  registrationEndsAtJalali: z.string().min(8),
  registrationEndsTime: z.string().optional(),
  isActive: z.boolean().optional(),
  isArchived: z.boolean().optional(),
  description: z.string().optional().nullable(),
});

export async function GET() {
  try {
    await requireAuth();
    const cycles = await listCycles();
    return jsonOk({ cycles });
  } catch (err) {
    return jsonError(err);
  }
}

export async function POST(req: Request) {
  try {
    const session = await requireAuth();
    requireSuperAdmin(session);
    const body = await req.json();
    const parsed = createCycleSchema.safeParse(body);
    if (!parsed.success) {
      throw new AppError(parsed.error.issues[0]?.message || 'اطلاعات دوره نامعتبر است.');
    }

    const cycle = await createCycle(parsed.data);
    await logAudit({
      session,
      action: 'CYCLE_CREATED',
      entityType: 'cycle',
      entityId: cycle.id,
      afterData: { title: cycle.title, jalaliYear: cycle.jalaliYear, isActive: cycle.isActive },
    });
    return jsonOk({ cycle }, 201);
  } catch (err) {
    return jsonError(err);
  }
}
