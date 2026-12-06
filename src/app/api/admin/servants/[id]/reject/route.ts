import { z } from 'zod';
import { jsonError, jsonOk } from '@/lib/http';
import { requireAuth } from '@/modules/auth/guards';
import { rejectServant } from '@/modules/servants/service';

const reasonSchema = z.object({ reason: z.string().optional().nullable() });

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireAuth();
    const { id } = await context.params;
    const body = await req.json().catch(() => ({}));
    const parsed = reasonSchema.safeParse(body);
    const servant = await rejectServant(
      id,
      parsed.success ? (parsed.data.reason ?? null) : null,
      session
    );
    return jsonOk({ servant });
  } catch (err) {
    return jsonError(err);
  }
}
