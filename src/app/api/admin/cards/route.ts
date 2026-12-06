import { jsonError, jsonOk } from '@/lib/http';
import { requireAuth } from '@/modules/auth/guards';
import { listIssuedCards } from '@/modules/cards/service';

export async function GET(req: Request) {
  try {
    const session = await requireAuth();
    const url = new URL(req.url);
    const cycleId = url.searchParams.get('cycleId') || undefined;
    const mosqueId = url.searchParams.get('mosqueId') || undefined;
    const statusParam = url.searchParams.get('status') || undefined;

    const cards = await listIssuedCards(session, {
      cycleId,
      mosqueId,
      status:
        statusParam && ['ACTIVE', 'REVOKED'].includes(statusParam)
          ? (statusParam as 'ACTIVE' | 'REVOKED')
          : undefined,
    });
    return jsonOk({ cards });
  } catch (err) {
    return jsonError(err);
  }
}
