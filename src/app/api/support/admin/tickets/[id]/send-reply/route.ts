import { NextResponse } from 'next/server';
import { jsonError, requireAdmin } from '@/lib/admin-auth';
import { sendTicketReply } from '@/lib/support-notify';
import { markReplySent, readTicket } from '@/lib/support-store';

/** Sends the draft reply (or the subject/body given) to the requester. Admins only: Hermes drafts, a person sends. */
export async function POST(request: Request, ctx: { params: Promise<{ id: string }> }) {
  const auth = await requireAdmin();
  if (!auth.ok) return auth.response;
  const ticket = await readTicket((await ctx.params).id);
  if (!ticket) return jsonError('Ticket not found.', 404, 'not_found');
  if (!ticket.email) return jsonError('This ticket has no email address to reply to.', 400, 'ticket_missing_email');
  const body = await request.json().catch(() => ({}));
  const subject = String(body.subject || ticket.draftReply.subject || `Re: ${ticket.subject}`).trim();
  const text = String(body.body || ticket.draftReply.body || '').trim();
  if (!text) return jsonError('Write the reply first.', 400, 'reply_body_required');
  const sent = await sendTicketReply(ticket, subject, text);
  if (!sent.ok) return jsonError(`Email not sent: ${sent.error}`, 502, sent.error);
  return NextResponse.json({ ok: true, ticket: await markReplySent(ticket.id, auth.email, subject) });
}
