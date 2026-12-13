import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/admin-auth';
import { BETA_FLAGS, PREVIEW_COOKIE, flagEnabled, type BetaFlag } from '@/lib/flags';

export async function GET() {
  const auth = await requireAdmin();
  if (!auth.ok) return auth.response;
  const preview = (await cookies()).get(PREVIEW_COOKIE)?.value;
  const flags = (Object.keys(BETA_FLAGS) as BetaFlag[]).map((name) => ({
    name,
    about: BETA_FLAGS[name].about,
    on: flagEnabled(name),
    onForYou: flagEnabled(name, preview),
    envOverride: process.env[`MWP_FLAG_${name.toUpperCase()}`] || null,
  }));
  return NextResponse.json({ ok: true, flags });
}
