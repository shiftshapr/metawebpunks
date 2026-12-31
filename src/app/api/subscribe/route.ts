import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { sendConfirmEmail, upsertPendingSubscriber } from '@/lib/broadcast';
import { PREVIEW_COOKIE, flagEnabled } from '@/lib/flags';
import { clientIp, rateLimited } from '@/lib/rate-limit';

/** Sign up for new-song emails. Sends a confirmation link; nothing else is sent until it is clicked. */
export async function POST(request: Request) {
  if (!flagEnabled('song_signup', (await cookies()).get(PREVIEW_COOKIE)?.value)) {
    return NextResponse.json({ ok: false, error: 'disabled' }, { status: 404 });
  }
  const body = await request.json().catch(() => ({}));
  if (String(body.website || '').trim()) return NextResponse.json({ ok: true, status: 'confirm_sent' });
  if (rateLimited(`subscribe:${clientIp(request)}`, 5, 60 * 60 * 1000)) {
    return NextResponse.json({ ok: false, error: 'rate_limited' }, { status: 429 });
  }
  const sub = await upsertPendingSubscriber(String(body.email || ''), String(body.source || 'site'));
  if (!sub.ok) {
    return NextResponse.json({ ok: false, error: sub.error }, { status: sub.error === 'database_unavailable' ? 503 : 400 });
  }
  if (sub.status === 'confirmed') return NextResponse.json({ ok: true, status: 'already_subscribed' });
  const sent = await sendConfirmEmail(sub.email, sub.token);
  return NextResponse.json({ ok: sent.ok, status: sent.ok ? 'confirm_sent' : 'email_failed' }, { status: sent.ok ? 200 : 502 });
}
