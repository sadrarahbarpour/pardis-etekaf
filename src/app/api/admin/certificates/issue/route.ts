import { z } from 'zod';
import { AppError, jsonError, jsonOk } from '@/lib/http';
import { requireAuth } from '@/modules/auth/guards';
import { issueOrGetCertificate } from '@/modules/certificates/service';

const issueSchema = z.object({
  registrationId: z.string().uuid('شناسه ثبت‌نام معتبر نیست.'),
});

export async function POST(req: Request) {
  try {
    const session = await requireAuth();
    const body = await req.json();
    const parsed = issueSchema.safeParse(body);
    if (!parsed.success) {
      throw new AppError(parsed.error.issues[0]?.message || 'ورودی نامعتبر است.');
    }
    const certificate = await issueOrGetCertificate(parsed.data.registrationId, session);
    return jsonOk({ certificate }, 201);
  } catch (err) {
    return jsonError(err);
  }
}
