import crypto from 'node:crypto';
import { and, desc, eq, inArray, isNull } from 'drizzle-orm';
import QRCode from 'qrcode';
import { getDb, schema } from '@/db';
import type { CardTemplateConfig } from '@/db/schema';
import { AppError } from '@/lib/http';
import { toPersianDigits } from '@/lib/jalali';
import type { SessionContext } from '@/modules/auth/session';
import { assertMosqueAccess, getAuthorizedMosqueIds } from '@/modules/auth/guards';

export const DEFAULT_CARD_TEMPLATE_CONFIG: CardTemplateConfig = {
  primaryColor: '#065F46',
  accentColor: '#B45309',
  textColor: '#0F172A',
  headerTitle: 'ستاد اعتکاف شهرستان پردیس',
  subtitle: 'کارت شناسایی معتکف',
  footerText: 'ارائه این کارت هنگام ورود و حضور در برنامه‌ها الزامی است.',
  showPhoto: false,
  showProgramType: true,
};

export const DEFAULT_KHADEM_TEMPLATE_CONFIG: CardTemplateConfig = {
  primaryColor: '#1E3A8A',
  accentColor: '#D97706',
  textColor: '#0F172A',
  headerTitle: 'ستاد اعتکاف شهرستان پردیس',
  subtitle: 'کارت شناسایی خادم افتخاری',
  footerText: 'خادم رسمی مراسم معنوی اعتکاف؛ همکاری با انتظامات و ستاد الزامی است.',
  showPhoto: true,
  showProgramType: true,
};

type DbOrTx =
  | ReturnType<typeof getDb>
  | Parameters<Parameters<ReturnType<typeof getDb>['transaction']>[0]>[0];

export async function resolveCardTemplate(
  dbOrTx: DbOrTx,
  cycleId: string,
  mosqueId: string,
  cardType: 'MOTAKAF' | 'KHADEM' = 'MOTAKAF'
) {
  const candidates = await dbOrTx
    .select()
    .from(schema.cardTemplates)
    .where(and(eq(schema.cardTemplates.cardType, cardType), eq(schema.cardTemplates.isActive, true)));

  const exact = candidates.find((t) => t.cycleId === cycleId && t.mosqueId === mosqueId);
  if (exact) return exact;

  const mosqueDefault = candidates.find((t) => t.cycleId === null && t.mosqueId === mosqueId);
  if (mosqueDefault) return mosqueDefault;

  const cycleDefault = candidates.find((t) => t.cycleId === cycleId && t.mosqueId === null);
  if (cycleDefault) return cycleDefault;

  const globalDefault = candidates.find((t) => t.cycleId === null && t.mosqueId === null);
  if (globalDefault) return globalDefault;

  const [created] = await dbOrTx
    .insert(schema.cardTemplates)
    .values({
      cycleId: null,
      mosqueId: null,
      cardType,
      name:
        cardType === 'KHADEM'
          ? 'قالب پیش‌فرض کارت خادمین شهرستان پردیس'
          : 'قالب پیش‌فرض شهرستان پردیس',
      config: cardType === 'KHADEM' ? DEFAULT_KHADEM_TEMPLATE_CONFIG : DEFAULT_CARD_TEMPLATE_CONFIG,
      isActive: true,
    })
    .returning();
  return created;
}

export async function issueCardForRegistration(
  tx: Parameters<Parameters<ReturnType<typeof getDb>['transaction']>[0]>[0],
  params: {
    registrationId: string;
    cycleId: string;
    mosqueId: string;
    jalaliYear: number;
    issuedByUserId: string;
  }
) {
  const existing = await tx
    .select()
    .from(schema.issuedCards)
    .where(
      and(
        eq(schema.issuedCards.registrationId, params.registrationId),
        eq(schema.issuedCards.status, 'ACTIVE')
      )
    )
    .limit(1);

  if (existing[0]) {
    return existing[0];
  }

  const template = await resolveCardTemplate(tx, params.cycleId, params.mosqueId, 'MOTAKAF');
  const randomDigits = String(crypto.randomInt(100000, 999999));
  const cardNumber = `ETK-${params.jalaliYear}-${randomDigits}`;
  const verifyToken = crypto.randomBytes(24).toString('base64url');

  const [created] = await tx
    .insert(schema.issuedCards)
    .values({
      cycleId: params.cycleId,
      mosqueId: params.mosqueId,
      cardType: 'MOTAKAF',
      registrationId: params.registrationId,
      cardNumber,
      verifyToken,
      templateId: template.id,
      status: 'ACTIVE',
      issuedBy: params.issuedByUserId,
    })
    .returning();

  return created;
}

export async function issueCardForServant(
  tx: Parameters<Parameters<ReturnType<typeof getDb>['transaction']>[0]>[0],
  params: {
    servantId: string;
    cycleId: string;
    mosqueId: string;
    jalaliYear: number;
    issuedByUserId: string;
  }
) {
  const existing = await tx
    .select()
    .from(schema.issuedCards)
    .where(
      and(
        eq(schema.issuedCards.servantId, params.servantId),
        eq(schema.issuedCards.status, 'ACTIVE')
      )
    )
    .limit(1);

  if (existing[0]) {
    return existing[0];
  }

  const template = await resolveCardTemplate(tx, params.cycleId, params.mosqueId, 'KHADEM');
  const randomDigits = String(crypto.randomInt(100000, 999999));
  const cardNumber = `KHD-${params.jalaliYear}-${randomDigits}`;
  const verifyToken = crypto.randomBytes(24).toString('base64url');

  const [created] = await tx
    .insert(schema.issuedCards)
    .values({
      cycleId: params.cycleId,
      mosqueId: params.mosqueId,
      cardType: 'KHADEM',
      servantId: params.servantId,
      cardNumber,
      verifyToken,
      templateId: template.id,
      status: 'ACTIVE',
      issuedBy: params.issuedByUserId,
    })
    .returning();

  return created;
}

export async function listCardTemplates(cycleId?: string) {
  const db = getDb();
  const rows = await db
    .select({
      id: schema.cardTemplates.id,
      cycleId: schema.cardTemplates.cycleId,
      mosqueId: schema.cardTemplates.mosqueId,
      cardType: schema.cardTemplates.cardType,
      name: schema.cardTemplates.name,
      logoPath: schema.cardTemplates.logoPath,
      backgroundImagePath: schema.cardTemplates.backgroundImagePath,
      config: schema.cardTemplates.config,
      isActive: schema.cardTemplates.isActive,
      mosqueName: schema.mosques.name,
      cycleTitle: schema.cycles.title,
    })
    .from(schema.cardTemplates)
    .leftJoin(schema.mosques, eq(schema.cardTemplates.mosqueId, schema.mosques.id))
    .leftJoin(schema.cycles, eq(schema.cardTemplates.cycleId, schema.cycles.id))
    .orderBy(desc(schema.cardTemplates.updatedAt));

  if (!cycleId) return rows;
  return rows.filter((r) => r.cycleId === null || r.cycleId === cycleId);
}

export async function upsertCardTemplate(input: {
  id?: string;
  cycleId?: string | null;
  mosqueId?: string | null;
  cardType?: 'MOTAKAF' | 'KHADEM';
  name: string;
  logoPath?: string | null;
  backgroundImagePath?: string | null;
  config: CardTemplateConfig;
  isActive?: boolean;
}) {
  const db = getDb();
  if (input.id) {
    const [updated] = await db
      .update(schema.cardTemplates)
      .set({
        cycleId: input.cycleId ?? null,
        mosqueId: input.mosqueId ?? null,
        cardType: input.cardType ?? 'MOTAKAF',
        name: input.name.trim(),
        ...(input.logoPath !== undefined ? { logoPath: input.logoPath } : {}),
        ...(input.backgroundImagePath !== undefined
          ? { backgroundImagePath: input.backgroundImagePath }
          : {}),
        config: input.config,
        isActive: input.isActive ?? true,
        updatedAt: new Date(),
      })
      .where(eq(schema.cardTemplates.id, input.id))
      .returning();
    if (!updated) throw new AppError('قالب کارت یافت نشد.', 404, 'NOT_FOUND');
    return updated;
  }

  const [created] = await db
    .insert(schema.cardTemplates)
    .values({
      cycleId: input.cycleId ?? null,
      mosqueId: input.mosqueId ?? null,
      cardType: input.cardType ?? 'MOTAKAF',
      name: input.name.trim(),
      logoPath: input.logoPath ?? null,
      backgroundImagePath: input.backgroundImagePath ?? null,
      config: input.config,
      isActive: input.isActive ?? true,
    })
    .returning();
  return created;
}

export async function listIssuedCards(
  session: SessionContext,
  filters?: {
    cycleId?: string;
    mosqueId?: string;
    status?: 'ACTIVE' | 'REVOKED';
    cardType?: 'MOTAKAF' | 'KHADEM';
  }
) {
  const db = getDb();
  const allowedIds = getAuthorizedMosqueIds(session);

  const conditions = [];
  if (allowedIds !== null) {
    if (allowedIds.length === 0) return [];
    conditions.push(inArray(schema.issuedCards.mosqueId, allowedIds));
  }
  if (filters?.mosqueId) {
    assertMosqueAccess(session, filters.mosqueId);
    conditions.push(eq(schema.issuedCards.mosqueId, filters.mosqueId));
  }
  if (filters?.cycleId) {
    conditions.push(eq(schema.issuedCards.cycleId, filters.cycleId));
  }
  if (filters?.status) {
    conditions.push(eq(schema.issuedCards.status, filters.status));
  }
  if (filters?.cardType) {
    conditions.push(eq(schema.issuedCards.cardType, filters.cardType));
  }

  const rows = await db
    .select({
      id: schema.issuedCards.id,
      cardNumber: schema.issuedCards.cardNumber,
      verifyToken: schema.issuedCards.verifyToken,
      cardType: schema.issuedCards.cardType,
      status: schema.issuedCards.status,
      issuedAt: schema.issuedCards.issuedAt,
      mosqueId: schema.issuedCards.mosqueId,
      mosqueName: schema.mosques.name,
      cycleId: schema.issuedCards.cycleId,
      cycleTitle: schema.cycles.title,
      regFirstName: schema.registrations.firstName,
      regLastName: schema.registrations.lastName,
      regTrackingCode: schema.registrations.trackingCode,
      programType: schema.cycleMosques.programType,
      srvFirstName: schema.servants.firstName,
      srvLastName: schema.servants.lastName,
      srvTrackingCode: schema.servants.trackingCode,
      srvRoleTitle: schema.servants.roleTitle,
    })
    .from(schema.issuedCards)
    .innerJoin(schema.mosques, eq(schema.issuedCards.mosqueId, schema.mosques.id))
    .innerJoin(schema.cycles, eq(schema.issuedCards.cycleId, schema.cycles.id))
    .leftJoin(schema.registrations, eq(schema.issuedCards.registrationId, schema.registrations.id))
    .leftJoin(
      schema.cycleMosques,
      eq(schema.registrations.cycleMosqueId, schema.cycleMosques.id)
    )
    .leftJoin(schema.servants, eq(schema.issuedCards.servantId, schema.servants.id))
    .where(conditions.length > 0 ? and(...conditions) : undefined)
    .orderBy(desc(schema.issuedCards.issuedAt));

  return rows.map((r) => ({
    id: r.id,
    cardNumber: r.cardNumber,
    verifyToken: r.verifyToken,
    cardType: r.cardType,
    status: r.status,
    issuedAt: r.issuedAt,
    mosqueId: r.mosqueId,
    mosqueName: r.mosqueName,
    cycleId: r.cycleId,
    cycleTitle: r.cycleTitle,
    firstName: r.cardType === 'KHADEM' ? r.srvFirstName : r.regFirstName,
    lastName: r.cardType === 'KHADEM' ? r.srvLastName : r.regLastName,
    trackingCode: r.cardType === 'KHADEM' ? r.srvTrackingCode : r.regTrackingCode,
    programType: r.programType,
    roleTitle: r.srvRoleTitle,
  }));
}

export async function revokeCard(cardId: string, session: SessionContext) {
  const db = getDb();
  const [card] = await db
    .select()
    .from(schema.issuedCards)
    .where(eq(schema.issuedCards.id, cardId))
    .limit(1);

  if (!card) throw new AppError('کارت مورد نظر یافت نشد.', 404, 'NOT_FOUND');
  assertMosqueAccess(session, card.mosqueId);

  const [updated] = await db
    .update(schema.issuedCards)
    .set({ status: 'REVOKED', revokedAt: new Date() })
    .where(eq(schema.issuedCards.id, cardId))
    .returning();
  return updated;
}

export async function getPublicCardByToken(verifyToken: string, baseUrl: string) {
  const db = getDb();
  const rows = await db
    .select({
      id: schema.issuedCards.id,
      cardNumber: schema.issuedCards.cardNumber,
      verifyToken: schema.issuedCards.verifyToken,
      cardType: schema.issuedCards.cardType,
      status: schema.issuedCards.status,
      issuedAt: schema.issuedCards.issuedAt,
      mosqueName: schema.mosques.name,
      mosqueAddress: schema.mosques.address,
      cycleTitle: schema.cycles.title,
      jalaliYear: schema.cycles.jalaliYear,
      cycleStartDate: schema.cycles.startDate,
      cycleEndDate: schema.cycles.endDate,
      regFirstName: schema.registrations.firstName,
      regLastName: schema.registrations.lastName,
      regNationalCode: schema.registrations.nationalCode,
      regPhotoPath: schema.registrations.photoPath,
      regFeeToman: schema.registrations.feeSnapshotToman,
      regPaymentMethod: schema.registrations.paymentMethod,
      regPaymentStatus: schema.registrations.paymentStatus,
      registrationStatus: schema.registrations.status,
      registrationDeletedAt: schema.registrations.deletedAt,
      programType: schema.cycleMosques.programType,
      srvFirstName: schema.servants.firstName,
      srvLastName: schema.servants.lastName,
      srvPhotoPath: schema.servants.photoPath,
      srvRoleTitle: schema.servants.roleTitle,
      servantStatus: schema.servants.status,
      servantDeletedAt: schema.servants.deletedAt,
      templateName: schema.cardTemplates.name,
      templateLogoPath: schema.cardTemplates.logoPath,
      templateBgPath: schema.cardTemplates.backgroundImagePath,
      templateConfig: schema.cardTemplates.config,
    })
    .from(schema.issuedCards)
    .innerJoin(schema.mosques, eq(schema.issuedCards.mosqueId, schema.mosques.id))
    .innerJoin(schema.cycles, eq(schema.issuedCards.cycleId, schema.cycles.id))
    .innerJoin(schema.cardTemplates, eq(schema.issuedCards.templateId, schema.cardTemplates.id))
    .leftJoin(schema.registrations, eq(schema.issuedCards.registrationId, schema.registrations.id))
    .leftJoin(
      schema.cycleMosques,
      eq(schema.registrations.cycleMosqueId, schema.cycleMosques.id)
    )
    .leftJoin(schema.servants, eq(schema.issuedCards.servantId, schema.servants.id))
    .where(
      and(
        eq(schema.issuedCards.verifyToken, verifyToken),
        isNull(schema.registrations.deletedAt),
        isNull(schema.servants.deletedAt)
      )
    )
    .limit(1);

  const card = rows[0];
  if (!card) return null;

  const verifyUrl = `${baseUrl.replace(/\/+$/, '')}/card/verify/${card.verifyToken}`;
  const qrDataUrl = await QRCode.toDataURL(verifyUrl, {
    width: 220,
    margin: 1,
    errorCorrectionLevel: 'M',
  });

  const isKhadem = card.cardType === 'KHADEM';
  const isValid = isKhadem
    ? card.status === 'ACTIVE' && card.servantStatus === 'APPROVED'
    : card.status === 'ACTIVE' && card.registrationStatus === 'APPROVED';

  return {
    id: card.id,
    cardNumber: card.cardNumber,
    cardNumberFa: toPersianDigits(card.cardNumber),
    verifyToken: card.verifyToken,
    cardType: card.cardType,
    status: card.status,
    issuedAt: card.issuedAt,
    mosqueName: card.mosqueName,
    mosqueAddress: card.mosqueAddress,
    cycleTitle: card.cycleTitle,
    jalaliYear: card.jalaliYear,
    cycleStartDate: card.cycleStartDate,
    cycleEndDate: card.cycleEndDate,
    firstName: isKhadem ? card.srvFirstName : card.regFirstName,
    lastName: isKhadem ? card.srvLastName : card.regLastName,
    nationalCode: isKhadem ? null : card.regNationalCode,
    feeSnapshotToman: isKhadem ? null : card.regFeeToman,
    paymentMethod: isKhadem ? null : card.regPaymentMethod,
    paymentStatus: isKhadem ? null : card.regPaymentStatus,
    photoPath: isKhadem ? card.srvPhotoPath : card.regPhotoPath,
    programType: card.programType,
    roleTitle: card.srvRoleTitle,
    templateName: card.templateName,
    templateLogoPath: card.templateLogoPath,
    templateBgPath: card.templateBgPath,
    templateConfig: card.templateConfig,
    verifyUrl,
    qrDataUrl,
    isValid,
  };
}
