import { and, desc, eq, inArray, isNull, sql } from 'drizzle-orm';
import { getDb, schema } from '@/db';
import { jsonError, jsonOk } from '@/lib/http';
import { getAuthorizedMosqueIds, requireAuth } from '@/modules/auth/guards';
import { getActiveCycle, listCycles } from '@/modules/cycles/service';
import { listCycleMosquesWithStats } from '@/modules/mosques/service';
import { getSystemSettings } from '@/modules/settings/service';

export async function GET(req: Request) {
  try {
    const session = await requireAuth();
    const url = new URL(req.url);
    const requestedCycleId = url.searchParams.get('cycleId');

    const [cycles, activeCycle, settings] = await Promise.all([
      listCycles(),
      getActiveCycle(),
      getSystemSettings(),
    ]);

    const selectedCycle =
      (requestedCycleId ? cycles.find((c) => c.id === requestedCycleId) : null) ??
      activeCycle ??
      cycles[0] ??
      null;

    if (!selectedCycle) {
      return jsonOk({
        cycles,
        selectedCycle: null,
        summary: {
          totalRegistrations: 0,
          pendingCount: 0,
          approvedCount: 0,
          rejectedCount: 0,
          totalCapacity: 0,
          remainingCapacity: 0,
          issuedCardsCount: 0,
        },
        mosqueStats: [],
        recentRegistrations: [],
        publicBaseUrl: settings.publicBaseUrl,
      });
    }

    const db = getDb();
    const allowedIds = getAuthorizedMosqueIds(session);
    const mosqueStats = await listCycleMosquesWithStats(
      selectedCycle.id,
      settings.capacityMode,
      session
    );

    const regConditions = [
      eq(schema.registrations.cycleId, selectedCycle.id),
      isNull(schema.registrations.deletedAt),
    ];
    if (allowedIds !== null) {
      if (allowedIds.length === 0) {
        return jsonOk({
          cycles,
          selectedCycle,
          summary: {
            totalRegistrations: 0,
            pendingCount: 0,
            approvedCount: 0,
            rejectedCount: 0,
            totalCapacity: 0,
            remainingCapacity: 0,
            issuedCardsCount: 0,
          },
          mosqueStats: [],
          recentRegistrations: [],
          publicBaseUrl: settings.publicBaseUrl,
        });
      }
      regConditions.push(inArray(schema.registrations.mosqueId, allowedIds));
    }

    const counts = await db
      .select({
        status: schema.registrations.status,
        cnt: sql<number>`count(*)::int`,
      })
      .from(schema.registrations)
      .where(and(...regConditions))
      .groupBy(schema.registrations.status);

    let pendingCount = 0;
    let approvedCount = 0;
    let rejectedCount = 0;
    let cancelledCount = 0;
    for (const c of counts) {
      if (c.status === 'PENDING') pendingCount = c.cnt;
      if (c.status === 'APPROVED') approvedCount = c.cnt;
      if (c.status === 'REJECTED') rejectedCount = c.cnt;
      if (c.status === 'CANCELLED') cancelledCount = c.cnt;
    }

    const cardConditions = [
      eq(schema.issuedCards.cycleId, selectedCycle.id),
      eq(schema.issuedCards.status, 'ACTIVE'),
    ];
    if (allowedIds !== null) {
      cardConditions.push(inArray(schema.issuedCards.mosqueId, allowedIds));
    }
    const [cardCntRow] = await db
      .select({ cnt: sql<number>`count(*)::int` })
      .from(schema.issuedCards)
      .where(and(...cardConditions));

    const recentRegistrations = await db
      .select({
        id: schema.registrations.id,
        trackingCode: schema.registrations.trackingCode,
        firstName: schema.registrations.firstName,
        lastName: schema.registrations.lastName,
        status: schema.registrations.status,
        mosqueName: schema.mosques.name,
        createdAt: schema.registrations.createdAt,
      })
      .from(schema.registrations)
      .innerJoin(schema.mosques, eq(schema.registrations.mosqueId, schema.mosques.id))
      .where(and(...regConditions))
      .orderBy(desc(schema.registrations.createdAt))
      .limit(8);

    const totalCapacity = mosqueStats.reduce((sum, m) => sum + m.capacity, 0);
    const remainingCapacity = mosqueStats.reduce((sum, m) => sum + m.remainingCapacity, 0);

    return jsonOk({
      cycles,
      selectedCycle,
      summary: {
        totalRegistrations: pendingCount + approvedCount + rejectedCount + cancelledCount,
        pendingCount,
        approvedCount,
        rejectedCount,
        totalCapacity,
        remainingCapacity,
        issuedCardsCount: cardCntRow?.cnt ?? 0,
      },
      mosqueStats,
      recentRegistrations,
      publicBaseUrl: settings.publicBaseUrl,
    });
  } catch (err) {
    return jsonError(err);
  }
}
