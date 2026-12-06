import { z } from 'zod';
import { AppError, jsonError, jsonOk } from '@/lib/http';
import { requireAuth, requireSuperAdmin } from '@/modules/auth/guards';
import { logAudit } from '@/modules/auth/audit';
import { createMosque, listMosques } from '@/modules/mosques/service';

const createMosqueSchema = z.object({
  name: z.string().min(2, 'نام مسجد الزامی است.'),
  address: z.string().min(4, 'نشانی مسجد الزامی است.'),
  phone: z.string().optional().nullable(),
  isActive: z.boolean().optional(),
});

export async function GET() {
  try {
    const session = await requireAuth();
    const mosques = await listMosques(session);
    return jsonOk({ mosques });
  } catch (err) {
    return jsonError(err);
  }
}

export async function POST(req: Request) {
  try {
    const session = await requireAuth();
    requireSuperAdmin(session);
    const body = await req.json();
    const parsed = createMosqueSchema.safeParse(body);
    if (!parsed.success) {
      throw new AppError(parsed.error.issues[0]?.message || 'اطلاعات مسجد نامعتبر است.');
    }

    const mosque = await createMosque(parsed.data);
    await logAudit({
      session,
      mosqueId: mosque.id,
      action: 'MOSQUE_CREATED',
      entityType: 'mosque',
      entityId: mosque.id,
      afterData: { name: mosque.name },
    });

    return jsonOk({ mosque }, 201);
  } catch (err) {
    return jsonError(err);
  }
}
