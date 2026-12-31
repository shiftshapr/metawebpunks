import { NextResponse } from 'next/server';
import { jsonError, requireAdminOrHermes } from '@/lib/admin-auth';
import { patchTicket, readTicket } from '@/lib/support-store';

type Ctx = { params: Promise<{ id: string }> };

export async function GET(request: Request, ctx: Ctx) {
  const auth = await requireAdminOrHermes(request);
  if (!auth.ok) return auth.response;
  const ticket = await readTicket((await ctx.params).id);
  if (!ticket) return jsonError('Ticket not found.', 404, 'not_found');
  return NextResponse.json({ ok: true, ticket });
}

/** Body: { status?, outcome?: accepted|declined|made|null, songUrl?, resolution?, draftReply?: {subject, body}, note?: {text, kind} } */
export async function PATCH(request: Request, ctx: Ctx) {
  const auth = await requireAdminOrHermes(request);
  if (!auth.ok) return auth.response;
  const body = await request.json().catch(() => ({}));
  const result = await patchTicket((await ctx.params).id, body, auth.email);
  if (!result.ok) return jsonError(result.error, result.error === 'not_found' ? 404 : 400, result.error);
  return NextResponse.json({ ok: true, ticket: result.value });
}
