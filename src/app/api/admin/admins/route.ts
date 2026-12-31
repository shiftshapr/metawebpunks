import { NextResponse } from 'next/server';
import { dbAdminEmails, envAdminEmails, jsonError, requireAdmin } from '@/lib/admin-auth';
import { db } from '@/lib/db';
import { normEmail } from '@/lib/env';

async function list() {
  const env = envAdminEmails();
  const fromDb = await dbAdminEmails();
  return [
    ...env.map((email) => ({ email, source: 'env' as const })),
    ...fromDb.filter((e) => !env.includes(e)).map((email) => ({ email, source: 'db' as const })),
  ];
}

export async function GET() {
  const auth = await requireAdmin();
  if (!auth.ok) return auth.response;
  return NextResponse.json({ ok: true, admins: await list() });
}

export async function POST(request: Request) {
  const auth = await requireAdmin();
  if (!auth.ok) return auth.response;
  const body = await request.json().catch(() => ({}));
  const email = normEmail(body.email);
  if (!email) return jsonError('Enter a valid email address.');
  const pool = await db();
  if (!pool) return jsonError('The database is not configured.', 503, 'database_unavailable');
  await pool.query(
    'INSERT INTO mwp_admin_user (email, added_by) VALUES ($1, $2) ON CONFLICT (email) DO NOTHING',
    [email, auth.email],
  );
  return NextResponse.json({ ok: true, admins: await list() });
}

export async function DELETE(request: Request) {
  const auth = await requireAdmin();
  if (!auth.ok) return auth.response;
  const email = normEmail(new URL(request.url).searchParams.get('email'));
  if (!email) return jsonError('Enter a valid email address.');
  if (envAdminEmails().includes(email)) {
    return jsonError('This admin is set in MWP_ADMIN_EMAILS on the server; remove it there.', 400, 'env_admin');
  }
  if (email === auth.email) return jsonError('You cannot remove yourself.', 400, 'self');
  const pool = await db();
  if (!pool) return jsonError('The database is not configured.', 503, 'database_unavailable');
  await pool.query('DELETE FROM mwp_admin_user WHERE email = $1', [email]);
  return NextResponse.json({ ok: true, admins: await list() });
}
