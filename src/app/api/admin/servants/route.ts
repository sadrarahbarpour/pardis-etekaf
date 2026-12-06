import { jsonError, jsonOk } from '@/lib/http';
import { requireAuth } from '@/modules/auth/guards';
import { listServantsForAdmin } from '@/modules/servants/service';

export async function GET(req: Request) {
  try {
    const session = await requireAuth();
    const url = new URL(req.url);
    const cycleId = url.searchParams.get('cycleId') || undefined;
    const mosqueId = url.searchParams.get('mosqueId') || undefined;
    const statusParam = url.searchParams.get('status') || undefined;
    const search = url.searchParams.get('search') || undefined;

    const servants = await listServantsForAdmin(session, {
      cycleId,
      mosqueId,
      status:
        statusParam && ['PENDING', 'APPROVED', 'REJECTED', 'CANCELLED'].includes(statusParam)
          ? (statusParam as 'PENDING' | 'APPROVED' | 'REJECTED' | 'CANCELLED')
          : undefined,
      search,
    });
    return jsonOk({ servants });
  } catch (err) {
    return jsonError(err);
  }
}
