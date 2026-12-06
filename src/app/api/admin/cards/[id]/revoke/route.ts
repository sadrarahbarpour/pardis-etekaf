import { jsonError, jsonOk } from '@/lib/http';
import { requireAuth } from '@/modules/auth/guards';
import { logAudit } from '@/modules/auth/audit';
import { revokeCard } from '@/modules/cards/service';

export async function POST(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireAuth();
    const { id } = await context.params;
    const card = await revokeCard(id, session);
    await logAudit({
      session,
      mosqueId: card.mosqueId,
      action: 'CARD_REVOKED',
      entityType: 'issued_card',
      entityId: card.id,
      afterData: { cardNumber: card.cardNumber, status: card.status },
    });
    return jsonOk({ card });
  } catch (err) {
    return jsonError(err);
  }
}
