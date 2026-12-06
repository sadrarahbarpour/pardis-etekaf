import crypto from 'node:crypto';
import { cookies, headers } from 'next/headers';
import { and, eq, gt } from 'drizzle-orm';
import { getDb, schema } from '@/db';

export const SESSION_COOKIE_NAME = 'pardis_etekaf_session';
const SESSION_TTL_HOURS = 12;

export interface SessionContext {
  sessionId: string;
  userId: string;
  fullName: string;
  username: string;
  role: 'SUPER_ADMIN' | 'MOSQUE_ADMIN';
  mosqueIds: string[];
  mosques: Array<{ id: string; name: string }>;
}

function hashToken(rawToken: string): string {
  const secret = process.env.SESSION_SECRET ?? 'dev-secret';
  return crypto.createHmac('sha256', secret).update(rawToken).digest('hex');
}

export async function createAdminSession(
  userId: string,
  meta?: { ipAddress?: string | null; userAgent?: string | null }
): Promise<{ rawToken: string; expiresAt: Date }> {
  const db = getDb();
  const rawToken = crypto.randomBytes(32).toString('base64url');
  const tokenHash = hashToken(rawToken);
  const expiresAt = new Date(Date.now() + SESSION_TTL_HOURS * 60 * 60 * 1000);

  await db.insert(schema.adminSessions).values({
    userId,
    tokenHash,
    ipAddress: meta?.ipAddress ?? null,
    userAgent: meta?.userAgent ?? null,
    expiresAt,
  });

  return { rawToken, expiresAt };
}

export async function setSessionCookie(rawToken: string, expiresAt: Date): Promise<void> {
  const cookieStore = await cookies();
  const isHttps =
    process.env.COOKIE_SECURE === 'true' ||
    Boolean(process.env.SPACE_HOST) ||
    (process.env.APP_BASE_URL ?? process.env.URL ?? '').startsWith('https://');
  const sameSite =
    (process.env.COOKIE_SAMESITE === 'none' || Boolean(process.env.SPACE_HOST)) && isHttps
      ? 'none'
      : 'lax';
  cookieStore.set(SESSION_COOKIE_NAME, rawToken, {
    httpOnly: true,
    sameSite,
    secure: isHttps,
    path: '/',
    expires: expiresAt,
  });
}

export async function clearSessionCookie(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE_NAME);
}

export async function revokeSessionByToken(rawToken: string): Promise<void> {
  const db = getDb();
  const tokenHash = hashToken(rawToken);
  await db.delete(schema.adminSessions).where(eq(schema.adminSessions.tokenHash, tokenHash));
}

export async function getSessionFromToken(rawToken: string | undefined): Promise<SessionContext | null> {
  if (!rawToken) return null;
  const db = getDb();
  const tokenHash = hashToken(rawToken);
  const now = new Date();

  const rows = await db
    .select({
      sessionId: schema.adminSessions.id,
      userId: schema.users.id,
      fullName: schema.users.fullName,
      username: schema.users.username,
      role: schema.users.role,
      isActive: schema.users.isActive,
    })
    .from(schema.adminSessions)
    .innerJoin(schema.users, eq(schema.adminSessions.userId, schema.users.id))
    .where(
      and(
        eq(schema.adminSessions.tokenHash, tokenHash),
        gt(schema.adminSessions.expiresAt, now)
      )
    )
    .limit(1);

  const row = rows[0];
  if (!row || !row.isActive) {
    return null;
  }

  let assignedMosques: Array<{ id: string; name: string }> = [];
  if (row.role === 'MOSQUE_ADMIN') {
    assignedMosques = await db
      .select({
        id: schema.mosques.id,
        name: schema.mosques.name,
      })
      .from(schema.mosqueAdmins)
      .innerJoin(schema.mosques, eq(schema.mosqueAdmins.mosqueId, schema.mosques.id))
      .where(
        and(
          eq(schema.mosqueAdmins.userId, row.userId),
          eq(schema.mosqueAdmins.isActive, true)
        )
      );
  }

  return {
    sessionId: row.sessionId,
    userId: row.userId,
    fullName: row.fullName,
    username: row.username,
    role: row.role,
    mosqueIds: assignedMosques.map((m) => m.id),
    mosques: assignedMosques,
  };
}

export async function getCurrentSession(): Promise<SessionContext | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  return getSessionFromToken(token);
}

export async function getRequestMeta(): Promise<{ ipAddress: string; userAgent: string }> {
  const h = await headers();
  const forwarded = h.get('x-forwarded-for');
  const ipAddress = forwarded?.split(',')[0]?.trim() || h.get('x-real-ip') || 'unknown';
  const userAgent = h.get('user-agent') || 'unknown';
  return { ipAddress, userAgent };
}
