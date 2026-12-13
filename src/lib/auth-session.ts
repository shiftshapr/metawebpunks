import { createHash } from 'crypto';
import { EncryptJWT, jwtDecrypt } from 'jose';
import { cookies } from 'next/headers';
import type { AuthUser } from '@/lib/auth-types';
import {
  clearedSessionCookies,
  readRawSessionCookie,
  splitSessionCookies,
  type CookieGetter,
  type CookieSetter,
  type SessionCookie,
} from '@/lib/auth-session-cookie';

export { SESSION_COOKIE, hasSessionCookie } from '@/lib/auth-session-cookie';

const MAX_AGE_SEC = 60 * 60 * 24;

/** Encrypted site session (jose A256GCM), set after Gov Hub verifies a Web3Auth sign-in. */
export interface SiteSession {
  verifierId: string;
  userId: string;
  username: string;
  displayName: string | null;
  profileImage?: string | null;
  email?: string | null;
}

function sessionSecretKey() {
  const secret = process.env.AUTH_SESSION_SECRET || '';
  if (!secret || secret.length < 16) throw new Error('AUTH_SESSION_SECRET must be set (min 16 chars)');
  if (/^[0-9a-f]{64}$/i.test(secret)) return Buffer.from(secret, 'hex');
  return createHash('sha256').update(secret).digest();
}

export async function encryptSession(payload: SiteSession): Promise<string> {
  return new EncryptJWT({ ...payload })
    .setProtectedHeader({ alg: 'dir', enc: 'A256GCM' })
    .setIssuedAt()
    .setExpirationTime(`${MAX_AGE_SEC}s`)
    .encrypt(sessionSecretKey());
}

export function applySessionCookies(target: CookieSetter, sessionCookies: SessionCookie[]) {
  for (const cookie of sessionCookies) target.set(cookie);
}

export async function setSessionCookies(target: CookieSetter, payload: SiteSession, existing?: CookieGetter) {
  applySessionCookies(target, splitSessionCookies(await encryptSession(payload), MAX_AGE_SEC, existing));
}

export async function readSessionFromCookieValue(raw: string | undefined | null): Promise<SiteSession | null> {
  try {
    if (!raw) return null;
    const { payload } = await jwtDecrypt(raw, sessionSecretKey());
    const verifierId = String(payload.verifierId || '');
    const userId = String(payload.userId || '');
    if (!verifierId || !userId) return null;
    return {
      verifierId,
      userId,
      username: String(payload.username || ''),
      displayName: payload.displayName ? String(payload.displayName) : null,
      profileImage: payload.profileImage ? String(payload.profileImage) : null,
      email: payload.email ? String(payload.email) : null,
    };
  } catch {
    return null;
  }
}

export async function readSessionFromCookies(store: CookieGetter): Promise<SiteSession | null> {
  return readSessionFromCookieValue(readRawSessionCookie(store));
}

export async function readSession(): Promise<SiteSession | null> {
  return readSessionFromCookies(await cookies());
}

export function sessionToAuthUser(session: SiteSession | null): AuthUser | null {
  if (!session) return null;
  return {
    id: session.userId,
    username: session.username,
    displayName: session.displayName,
    profileImage: session.profileImage ?? null,
    verifierId: session.verifierId,
  };
}

export async function clearSessionCookie() {
  applySessionCookies(await cookies(), clearedSessionCookies());
}
