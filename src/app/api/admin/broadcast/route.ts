import { NextResponse } from 'next/server';
import { jsonError, requireAdmin } from '@/lib/admin-auth';
import { listBroadcastLog, sendBroadcast, subscriberCounts } from '@/lib/broadcast';

const MESSAGES: Record<string, string> = {
  database_unavailable: 'The database is not configured.',
  subject_required: 'Add a subject.',
  html_required: 'Add a message.',
  invalid_test_email: 'The test address does not look right.',
  mail_not_configured: 'Email is not set up on this server (RESEND_API_KEY), so nothing was sent.',
};

export async function GET() {
  const auth = await requireAdmin();
  if (!auth.ok) return auth.response;
  return NextResponse.json({ ok: true, subscribers: await subscriberCounts(), log: await listBroadcastLog() });
}

/** Body: { subject, html, testEmail? }. With testEmail it goes only there; without it, to every confirmed subscriber. */
export async function POST(request: Request) {
  const auth = await requireAdmin();
  if (!auth.ok) return auth.response;
  const body = await request.json().catch(() => ({}));
  if (!body.testEmail && body.confirm !== 'SEND') {
    return jsonError('Type SEND to confirm a send to every subscriber.', 400, 'confirm_required');
  }
  const result = await sendBroadcast({
    subject: String(body.subject || ''),
    html: String(body.html || ''),
    testEmail: body.testEmail ? String(body.testEmail) : null,
    sentBy: auth.email,
  });
  if (!result.ok) return jsonError(MESSAGES[result.error] || result.error, result.error === 'database_unavailable' ? 503 : 400, result.error);
  return NextResponse.json(result);
}
