import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { readSession } from '@/lib/auth-session';
import { sendConfirmEmail, upsertPendingSubscriber } from '@/lib/broadcast';
import { PREVIEW_COOKIE, flagEnabled } from '@/lib/flags';
import { clientIp, rateLimited } from '@/lib/rate-limit';
import { parseSongRequest, songRequestBrief, songRequestSubject } from '@/lib/song-request';
import { sendTicketAck, sendTicketAlert } from '@/lib/support-notify';
import { createTicket, publicTicketSummary } from '@/lib/support-store';

/**
 * Request a song (/request/) → a support ticket with category song_request.
 * No sign-in needed (Daveed's choice, 13 Dec 2026); a signed-in requester is linked to
 * their account. Spam is held back by a hidden field and per-IP / per-email limits.
 */
export async function POST(request: Request) {
  const preview = (await cookies()).get(PREVIEW_COOKIE)?.value;
  if (!flagEnabled('song_requests', preview)) {
    return NextResponse.json({ ok: false, error: 'disabled', fallback: 'email' }, { status: 404 });
  }
  const body = await request.json().catch(() => null);
  if (!body || typeof body !== 'object') return NextResponse.json({ ok: false, error: 'invalid_json' }, { status: 400 });
  if (String(body.website || '').trim()) return NextResponse.json({ ok: true }); // honeypot

  const parsed = parseSongRequest(body);
  if (!parsed.ok) return NextResponse.json(parsed, { status: 400 });
  const req = parsed.request;

  const session = await readSession();
  const email = req.email || session?.email || null;
  const ip = clientIp(request);
  if (rateLimited(`song:${ip}`, 5, 60 * 60 * 1000) || (email && rateLimited(`song-email:${email}`, 3, 24 * 60 * 60 * 1000))) {
    return NextResponse.json(
      { ok: false, error: 'rate_limited', message: 'That is a lot of requests at once. Try again later.' },
      { status: 429 },
    );
  }

  const result = await createTicket({
    category: 'song_request',
    subject: songRequestSubject(req),
    body: songRequestBrief(req),
    email,
    handle: req.name || session?.displayName || null,
    userId: session?.userId || null,
    pageUrl: '/request/',
    request: req,
  });
  if (!result.ok) {
    const status = result.error === 'database_unavailable' ? 503 : 400;
    return NextResponse.json({ ok: false, error: result.error, fallback: 'email' }, { status });
  }

  await sendTicketAlert(result.value).catch((e) => console.warn('[mwp-song] alert failed', e));
  if (email) await sendTicketAck(result.value).catch((e) => console.warn('[mwp-song] ack failed', e));

  // Optional: every new daily song by email (double opt-in, so a mistyped address gets nothing more).
  let signup: string | null = null;
  if (email && body.subscribe === true && flagEnabled('song_signup', preview)) {
    const sub = await upsertPendingSubscriber(email, 'song_request');
    if (sub.ok && sub.status === 'pending') {
      await sendConfirmEmail(sub.email, sub.token).catch(() => null);
      signup = 'confirm_sent';
    } else if (sub.ok) signup = 'already_subscribed';
  }
  return NextResponse.json({ ok: true, ticket: publicTicketSummary(result.value), signup });
}
