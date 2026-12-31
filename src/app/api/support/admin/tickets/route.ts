import { NextResponse } from 'next/server';
import { requireAdminOrHermes } from '@/lib/admin-auth';
import { searchTickets } from '@/lib/support-store';

/** Admin queue (also Hermes, with the bearer key). ?category=song_request&status=open&q=… */
export async function GET(request: Request) {
  const auth = await requireAdminOrHermes(request);
  if (!auth.ok) return auth.response;
  const p = new URL(request.url).searchParams;
  const result = await searchTickets({
    q: p.get('q') || undefined,
    category: p.get('category') || undefined,
    status: p.get('status') || undefined,
    limit: Number(p.get('limit')) || 100,
    offset: Number(p.get('offset')) || 0,
  });
  return NextResponse.json({ ok: true, ...result });
}
