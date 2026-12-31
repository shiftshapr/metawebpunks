/** Email through Resend (estate standard). Without RESEND_API_KEY nothing is sent and callers are told. */
export type MailResult = { ok: true; id?: string } | { ok: false; error: string; detail?: unknown };

export function mailFrom(): string {
  return String(process.env.MWP_MAIL_FROM || 'Metaweb Punks <songs@metawebpunks.xyz>').trim();
}

export function mailConfigured(): boolean {
  return Boolean(String(process.env.RESEND_API_KEY || '').trim());
}

export async function sendEmail(payload: {
  to: string;
  subject: string;
  html: string;
  text?: string;
  replyTo?: string;
  headers?: Record<string, string>;
}): Promise<MailResult> {
  const apiKey = String(process.env.RESEND_API_KEY || '').trim();
  if (!apiKey) {
    console.warn('[mwp-mail] RESEND_API_KEY not set; not sending', payload.subject);
    return { ok: false, error: 'resend_not_configured' };
  }
  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: mailFrom(),
        to: [payload.to],
        subject: payload.subject,
        html: payload.html,
        text: payload.text,
        reply_to: payload.replyTo,
        headers: payload.headers,
      }),
      signal: AbortSignal.timeout(15000),
    });
    const data = (await res.json().catch(() => ({}))) as { id?: string; message?: string };
    if (!res.ok) return { ok: false, error: 'send_failed', detail: data };
    return { ok: true, id: data.id };
  } catch (err) {
    return { ok: false, error: 'send_failed', detail: err instanceof Error ? err.message : String(err) };
  }
}
