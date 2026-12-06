import { z } from 'zod';
import { AppError, jsonError, jsonOk } from '@/lib/http';
import { requireAuth, requireSuperAdmin } from '@/modules/auth/guards';
import { updateSmsTemplate } from '@/modules/sms';

const schemaBody = z.object({
  key: z.string().min(2),
  bodyTemplate: z.string().min(3),
  isActive: z.boolean().optional(),
});

export async function PATCH(req: Request) {
  try {
    const session = await requireAuth();
    requireSuperAdmin(session);
    const body = await req.json();
    const parsed = schemaBody.safeParse(body);
    if (!parsed.success) throw new AppError('اطلاعات قالب پیامک نامعتبر است.');

    const template = await updateSmsTemplate(
      parsed.data.key,
      { bodyTemplate: parsed.data.bodyTemplate, isActive: parsed.data.isActive },
      session
    );
    return jsonOk({ template });
  } catch (err) {
    return jsonError(err);
  }
}
