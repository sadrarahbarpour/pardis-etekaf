import { z } from 'zod';
import { AppError, jsonError, jsonOk } from '@/lib/http';
import { requireAuth, requireSuperAdmin } from '@/modules/auth/guards';
import { logAudit } from '@/modules/auth/audit';
import { createAdminUser, listAdminUsers } from '@/modules/users/service';

const createUserSchema = z.object({
  fullName: z.string().min(2, 'نام کامل باید حداقل ۲ حرف باشد.'),
  username: z.string().min(3, 'نام کاربری باید حداقل ۳ کاراکتر باشد.'),
  mobile: z.string().optional().nullable(),
  password: z.string().min(8, 'رمز عبور باید حداقل ۸ کاراکتر باشد.'),
  role: z.enum(['SUPER_ADMIN', 'MOSQUE_ADMIN']),
  mosqueId: z.string().uuid().optional().nullable(),
});

export async function GET() {
  try {
    const session = await requireAuth();
    requireSuperAdmin(session);
    const users = await listAdminUsers();
    return jsonOk({ users });
  } catch (err) {
    return jsonError(err);
  }
}

export async function POST(req: Request) {
  try {
    const session = await requireAuth();
    requireSuperAdmin(session);
    const body = await req.json();
    const parsed = createUserSchema.safeParse(body);
    if (!parsed.success) {
      throw new AppError(parsed.error.issues[0]?.message || 'ورودی نامعتبر است.');
    }

    const created = await createAdminUser(parsed.data);
    await logAudit({
      session,
      mosqueId: parsed.data.mosqueId ?? null,
      action: 'ADMIN_USER_CREATED',
      entityType: 'user',
      entityId: created.id,
      afterData: {
        username: created.username,
        role: created.role,
        mosqueId: parsed.data.mosqueId ?? null,
      },
    });

    return jsonOk({ user: created }, 201);
  } catch (err) {
    return jsonError(err);
  }
}
