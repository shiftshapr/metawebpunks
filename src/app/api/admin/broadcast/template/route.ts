import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/admin-auth';
import { newSongTemplate } from '@/lib/broadcast';

export async function POST(request: Request) {
  const auth = await requireAdmin();
  if (!auth.ok) return auth.response;
  const body = await request.json().catch(() => ({}));
  return NextResponse.json({
    ok: true,
    ...newSongTemplate({ title: String(body.title || ''), slug: String(body.slug || ''), blurb: String(body.blurb || '') }),
  });
}
