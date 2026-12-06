import { z } from 'zod';
import { AppError, jsonError, jsonOk } from '@/lib/http';
import { requireAuth, requireSuperAdmin } from '@/modules/auth/guards';
import { logAudit } from '@/modules/auth/audit';
import { getActiveCycle } from '@/modules/cycles/service';
import { createCycleMosque, listCycleMosquesWithStats } from '@/modules/mosques/service';
import { getSystemSettings } from '@/modules/settings/service';

const createCycleMosqueSchema = z.object({
  cycleId: z.string().uuid(),
  mosqueId: z.string().uuid(),
  programType: z.enum([
    'PUBLIC_MEN',
    'PUBLIC_WOMEN',
    'MOTHER_CHILD',
    'FATHER_CHILD',
    'STUDENT_BOYS',
    'STUDENT_GIRLS',
  ]),
  titleSuffix: z.string().optional().nullable(),
  acceptedGender: z.enum(['MALE', 'FEMALE', 'BOTH']),
  minAge: z.number().int().min(1).max(100),
  maxAge: z.number().int().min(1).max(120),
  capacity: z.number().int().min(1),
  feeToman: z.number().int().min(0),
  description: z.string().optional().nullable(),
  isActive: z.boolean().optional(),
});

export async function GET(req: Request) {
  try {
    const session = await requireAuth();
    const url = new URL(req.url);
    let cycleId = url.searchParams.get('cycleId');
    if (!cycleId) {
      const active = await getActiveCycle();
      cycleId = active?.id ?? null;
    }
    if (!cycleId) {
      return jsonOk({ items: [] });
    }
    const settings = await getSystemSettings();
    const items = await listCycleMosquesWithStats(cycleId, settings.capacityMode, session);
    return jsonOk({ items });
  } catch (err) {
    return jsonError(err);
  }
}

export async function POST(req: Request) {
  try {
    const session = await requireAuth();
    requireSuperAdmin(session);
    const body = await req.json();
    const parsed = createCycleMosqueSchema.safeParse(body);
    if (!parsed.success) {
      throw new AppError(parsed.error.issues[0]?.message || 'اطلاعات برنامه نامعتبر است.');
    }

    const item = await createCycleMosque(parsed.data);
    await logAudit({
      session,
      mosqueId: item.mosqueId,
      action: 'CYCLE_MOSQUE_CREATED',
      entityType: 'cycle_mosque',
      entityId: item.id,
      afterData: {
        cycleId: item.cycleId,
        programType: item.programType,
        capacity: item.capacity,
        feeToman: item.feeToman,
      },
    });
    return jsonOk({ item }, 201);
  } catch (err) {
    return jsonError(err);
  }
}
