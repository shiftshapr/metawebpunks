import crypto from 'crypto';
import sanitizeHtml from 'sanitize-html';
import { db } from '@/lib/db';
import { escapeHtml, normEmail, normStr, publicBase } from '@/lib/env';
import { mailConfigured, sendEmail } from '@/lib/mail';

/**
 * New-song emails. The audience is mwp_subscriber: people who signed up on the site and
 * clicked the confirmation link (double opt-in), plus song requesters who ticked "email me".
 * Every message carries a one-click unsubscribe (List-Unsubscribe + RFC 8058 POST) and a
 * footer link. Nothing is sent without an admin pressing Send in /admin/.
 */
export type SubscriberStatus = 'pending' | 'confirmed' | 'unsubscribed';

export function newToken(): string {
  return crypto.randomBytes(24).toString('base64url');
}

export function unsubscribeUrl(token: string): string {
  return `${publicBase()}/api/broadcast/unsubscribe/?token=${encodeURIComponent(token)}`;
}

export function confirmUrl(token: string): string {
  return `${publicBase()}/api/subscribe/confirm/?token=${encodeURIComponent(token)}`;
}

/** Add or re-ask a subscriber; returns the token to email a confirmation link with. Confirmed rows are left alone. */
export async function upsertPendingSubscriber(emailRaw: string, source: string) {
  const email = normEmail(emailRaw);
  if (!email) return { ok: false as const, error: 'invalid_email' };
  const pool = await db();
  if (!pool) return { ok: false as const, error: 'database_unavailable' };
  const res = await pool.query(
    `INSERT INTO mwp_subscriber (email, status, token, source) VALUES ($1, 'pending', $2, $3)
     ON CONFLICT (email) DO UPDATE SET
       status = CASE WHEN mwp_subscriber.status = 'confirmed' THEN 'confirmed' ELSE 'pending' END,
       unsubscribed_at = CASE WHEN mwp_subscriber.status = 'confirmed' THEN mwp_subscriber.unsubscribed_at ELSE NULL END
     RETURNING email, status, token`,
    [email, newToken(), normStr(source, 40) || 'site'],
  );
  const row = res.rows[0];
  return { ok: true as const, email: row.email as string, status: row.status as SubscriberStatus, token: row.token as string };
}

export async function sendConfirmEmail(email: string, token: string) {
  const link = confirmUrl(token);
  return sendEmail({
    to: email,
    subject: 'Confirm: new Metaweb Punks songs by email',
    html: `<!DOCTYPE html><html><body style="font-family:Georgia,serif;line-height:1.6;color:#111;">
<p>Someone (hopefully you) asked for an email whenever Metaweb Punks put out a new song.</p>
<p><a href="${link}">Yes, send me new songs</a></p>
<p style="font-size:12px;color:#666;">If this wasn't you, ignore this email and nothing happens.</p></body></html>`,
    text: `Confirm new Metaweb Punks songs by email: ${link}\n\nIf this wasn't you, ignore this email.`,
  });
}

export async function confirmSubscriber(token: string): Promise<boolean> {
  const pool = await db();
  if (!pool || !token) return false;
  const res = await pool.query(
    `UPDATE mwp_subscriber SET status='confirmed', confirmed_at=coalesce(confirmed_at, now()), unsubscribed_at=NULL
     WHERE token=$1 RETURNING email`,
    [token],
  );
  return Boolean(res.rowCount);
}

export async function unsubscribeByToken(token: string): Promise<boolean> {
  const pool = await db();
  if (!pool || !token) return false;
  const res = await pool.query(
    `UPDATE mwp_subscriber SET status='unsubscribed', unsubscribed_at=now() WHERE token=$1 RETURNING email`,
    [token],
  );
  return Boolean(res.rowCount);
}

export async function subscriberCounts() {
  const pool = await db();
  if (!pool) return { pending: 0, confirmed: 0, unsubscribed: 0 };
  const res = await pool.query(`SELECT status, count(*)::int AS n FROM mwp_subscriber GROUP BY status`);
  const out = { pending: 0, confirmed: 0, unsubscribed: 0 } as Record<SubscriberStatus, number>;
  for (const r of res.rows) out[r.status as SubscriberStatus] = r.n;
  return out;
}

const SANITIZE: sanitizeHtml.IOptions = {
  allowedTags: sanitizeHtml.defaults.allowedTags.concat(['img', 'h1', 'h2']),
  allowedAttributes: { a: ['href', 'target', 'rel'], img: ['src', 'alt', 'width', 'height'] },
  allowedSchemes: ['http', 'https', 'mailto'],
  transformTags: { a: sanitizeHtml.simpleTransform('a', { rel: 'noopener noreferrer', target: '_blank' }) },
};

export function sanitizeBroadcastHtml(html: string): string {
  return sanitizeHtml(String(html || ''), SANITIZE);
}

export function stripHtml(html: string): string {
  return sanitizeHtml(html, { allowedTags: [], allowedAttributes: {} }).replace(/\s+/g, ' ').trim();
}

export function renderBroadcast(bodyHtml: string, unsubUrl: string) {
  const clean = sanitizeBroadcastHtml(bodyHtml);
  const html = `<!DOCTYPE html><html><body style="font-family:Georgia,serif;line-height:1.6;color:#111;max-width:600px;">
${clean}
<hr style="border:none;border-top:1px solid #ddd;margin:2em 0 1em;" />
<p style="font-size:12px;color:#666;">You get this because you asked for new Metaweb Punks songs by email.
<a href="${escapeHtml(unsubUrl)}">Unsubscribe</a> (one click).</p></body></html>`;
  const text = `${stripHtml(clean)}\n\n--\nUnsubscribe: ${unsubUrl}`;
  return { html, text };
}

/** A starting draft for a new daily song; the admin edits it before sending. */
export function newSongTemplate(input: { title: string; slug: string; blurb?: string }) {
  const title = normStr(input.title, 120) || 'New song';
  const slug = normStr(input.slug, 120).replace(/[^a-zA-Z0-9_-]/g, '');
  const url = `${publicBase()}/songs/${slug}/`;
  return {
    subject: `New Metaweb Punks song: ${title}`,
    html: `<h2>${escapeHtml(title)}</h2>
<p>${escapeHtml(normStr(input.blurb, 600) || 'Today\'s song is out.')}</p>
<p><a href="${url}">Listen to ${escapeHtml(title)}</a></p>
<p>Got a topic for a future song? <a href="${publicBase()}/request/">Request one</a>.</p>`,
  };
}

export type SendResult = {
  ok: true;
  id: string;
  testMode: boolean;
  recipientCount: number;
  successCount: number;
  failureCount: number;
};

export async function sendBroadcast(input: {
  subject: string;
  html: string;
  sentBy: string;
  testEmail?: string | null;
}): Promise<SendResult | { ok: false; error: string }> {
  const pool = await db();
  if (!pool) return { ok: false, error: 'database_unavailable' };
  const subject = normStr(input.subject, 200);
  const bodyHtml = sanitizeBroadcastHtml(normStr(input.html, 50000));
  if (!subject) return { ok: false, error: 'subject_required' };
  if (!bodyHtml) return { ok: false, error: 'html_required' };
  if (!mailConfigured()) return { ok: false, error: 'mail_not_configured' };

  const testEmail = input.testEmail ? normEmail(input.testEmail) : null;
  if (input.testEmail && !testEmail) return { ok: false, error: 'invalid_test_email' };
  const testMode = Boolean(testEmail);

  const targets: { email: string; token: string }[] = testMode
    ? [{ email: testEmail!, token: 'test' }]
    : (await pool.query(`SELECT email, token FROM mwp_subscriber WHERE status='confirmed' ORDER BY email`)).rows;

  const id = crypto.randomUUID();
  const results: { email: string; ok: boolean; error?: string }[] = [];
  for (const t of targets) {
    const unsub = unsubscribeUrl(t.token);
    const { html, text } = renderBroadcast(bodyHtml, unsub);
    const r = await sendEmail({
      to: t.email,
      subject: testMode ? `[TEST] ${subject}` : subject,
      html,
      text,
      headers: testMode
        ? undefined
        : { 'List-Unsubscribe': `<${unsub}>`, 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' },
    });
    results.push(r.ok ? { email: t.email, ok: true } : { email: t.email, ok: false, error: r.error });
    // Resend allows a few requests per second; stay well under it.
    if (!testMode) await new Promise((res) => setTimeout(res, 300));
  }
  const successCount = results.filter((r) => r.ok).length;
  await pool.query(
    `INSERT INTO mwp_broadcast_log (id, subject, html, sent_by, test_mode, recipient_count, success_count, failure_count, recipients)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9::jsonb)`,
    [id, subject, bodyHtml, normStr(input.sentBy, 120), testMode, results.length, successCount, results.length - successCount, JSON.stringify(results)],
  );
  return { ok: true, id, testMode, recipientCount: results.length, successCount, failureCount: results.length - successCount };
}

export async function listBroadcastLog(limit = 30) {
  const pool = await db();
  if (!pool) return [];
  const res = await pool.query(
    `SELECT id, subject, sent_at, sent_by, test_mode, recipient_count, success_count, failure_count
     FROM mwp_broadcast_log ORDER BY sent_at DESC LIMIT $1`,
    [Math.min(100, Math.max(1, limit))],
  );
  return res.rows.map((r) => ({
    id: r.id as string,
    subject: r.subject as string,
    sentAt: new Date(r.sent_at).toISOString(),
    sentBy: r.sent_by as string,
    testMode: Boolean(r.test_mode),
    recipientCount: r.recipient_count as number,
    successCount: r.success_count as number,
    failureCount: r.failure_count as number,
  }));
}
