import { NextResponse } from 'next/server';
import { readSession } from '@/lib/auth-session';
import { normEmail } from '@/lib/env';
import { clientIp, rateLimited } from '@/lib/rate-limit';
import { sendTicketAck, sendTicketAlert } from '@/lib/support-notify';
import { createTicket, publicTicketSummary, searchTickets } from '@/lib/support-store';

const MESSAGES: Record<string, string> = {
  invalid_category: 'Choose a topic.',
  invalid_urgency: 'Choose how urgent it is.',
  subject_required: 'Add a subject.',
  body_required: 'Add a message.',
  database_unavailable: 'Support is not available right now. Email contact@metawebpunks.xyz instead.',
};

/** The signed-in visitor's own tickets. */
export async function GET() {
  const session = await readSession();
  if (!session) return NextResponse.json({ ok: false, error: 'auth_required' }, { status: 401 });
  const { tickets, total } = await searchTickets({ userId: session.userId, limit: 50 });
  return NextResponse.json({ ok: true, total, tickets: tickets.map(publicTicketSummary) });
}

/** A general support message. Signed-in visitors are linked to their account; others must give an email. */
export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  if (!body || typeof body !== 'object') return NextResponse.json({ ok: false, error: 'invalid_json' }, { status: 400 });
  if (String(body.website || '').trim()) return NextResponse.json({ ok: true }); // honeypot: pretend it worked
  if (rateLimited(`support:${clientIp(request)}`, 5, 60 * 60 * 1000)) {
    return NextResponse.json({ ok: false, error: 'rate_limited', message: 'Too many messages. Try again in an hour.' }, { status: 429 });
  }
  const session = await readSession();
  const email = normEmail(session?.email) || normEmail(body.email);
  if (!email) {
    return NextResponse.json({ ok: false, error: 'email_required', message: 'Add your email so we can reply.' }, { status: 400 });
  }
  const category = String(body.category || 'general');
  if (category === 'song_request') {
    return NextResponse.json({ ok: false, error: 'invalid_category', message: 'Use the Request a song page.' }, { status: 400 });
  }
  const result = await createTicket({
    category,
    urgency: String(body.urgency || 'non_blocking'),
    subject: String(body.subject || ''),
    body: String(body.body || ''),
    email,
    handle: session?.displayName || session?.username || String(body.name || '') || null,
    userId: session?.userId || null,
    pageUrl: String(body.pageUrl || '') || null,
  });
  if (!result.ok) {
    return NextResponse.json(
      { ok: false, error: result.error, message: MESSAGES[result.error] || 'Could not send.' },
      { status: result.error === 'database_unavailable' ? 503 : 400 },
    );
  }
  await sendTicketAlert(result.value).catch((e) => console.warn('[mwp-support] alert failed', e));
  await sendTicketAck(result.value).catch((e) => console.warn('[mwp-support] ack failed', e));
  return NextResponse.json({ ok: true, ticket: publicTicketSummary(result.value) });
}
