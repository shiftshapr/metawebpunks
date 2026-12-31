import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { readSessionFromCookies } from '@/lib/auth-session';
import type { CookieGetter } from '@/lib/auth-session-cookie';
import { db } from '@/lib/db';
import { normEmail } from '@/lib/env';

/**
 * Admins: emails in MWP_ADMIN_EMAILS (set in the PM2 config, cannot be removed from the UI)
 * plus rows in mwp_admin_user (added from /admin/). A signed-in session whose email is on
 * either list is an admin. Hermes (the estate agent) uses a bearer key instead.
 */
export function envAdminEmails(): string[] {
  return String(process.env.MWP_ADMIN_EMAILS ?? '')
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
}

export async function dbAdminEmails(): Promise<string[]> {
  const pool = await db();
  if (!pool) return [];
  const res = await pool.query('SELECT email FROM mwp_admin_user ORDER BY email');
  return res.rows.map((r) => String(r.email));
}

export async function allAdminEmails(): Promise<string[]> {
  return [...new Set([...envAdminEmails(), ...(await dbAdminEmails())])].sort();
}

export async function isAdminEmail(email: string | null | undefined): Promise<boolean> {
  const e = normEmail(email);
  if (!e) return false;
  if (envAdminEmails().includes(e)) return true;
  return (await dbAdminEmails()).includes(e);
}

export async function resolveAdminEmail(store: CookieGetter): Promise<string | null> {
  const session = await readSessionFromCookies(store);
  const email = normEmail(session?.email);
  if (!email) return null;
  return (await isAdminEmail(email)) ? email : null;
}

export function hermesApiKey(): string {
  return String(process.env.MWP_HERMES_API_KEY || '').trim();
}

export function hermesAuthorized(request: Request): boolean {
  const secret = hermesApiKey();
  if (!secret) return false;
  const auth = request.headers.get('authorization') || '';
  const bearer = auth.startsWith('Bearer ') ? auth.slice(7).trim() : '';
  const alt = request.headers.get('x-mwp-hermes-key')?.trim() || '';
  return bearer === secret || alt === secret;
}

export type AdminAuth = { ok: true; email: string } | { ok: false; response: NextResponse };

/** For /api/admin/* routes. 401 when signed out, 403 when signed in without admin rights. */
export async function requireAdmin(): Promise<AdminAuth> {
  const store = await cookies();
  const email = await resolveAdminEmail(store);
  if (email) return { ok: true, email };
  const session = await readSessionFromCookies(store);
  if (session) {
    return {
      ok: false,
      response: NextResponse.json(
        { ok: false, error: 'forbidden', message: 'Your account is signed in but is not a Metaweb Punks admin.' },
        { status: 403 },
      ),
    };
  }
  return { ok: false, response: NextResponse.json({ ok: false, error: 'unauthorized' }, { status: 401 }) };
}

/** Admin session or the Hermes bearer key (support queue routes). */
export async function requireAdminOrHermes(request: Request): Promise<AdminAuth> {
  if (hermesAuthorized(request)) return { ok: true, email: 'hermes' };
  return requireAdmin();
}

export function jsonError(message: string, status = 400, error = 'bad_request') {
  return NextResponse.json({ ok: false, error, message }, { status });
}
