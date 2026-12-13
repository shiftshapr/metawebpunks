import { escapeHtml, publicBase } from '@/lib/env';
import { sendEmail } from '@/lib/mail';
import type { SupportTicket } from '@/lib/support-store';

/** Where new-ticket alerts go. MWP_SUPPORT_ALERT_EMAIL, comma-separated for several. */
export function alertRecipients(): string[] {
  return String(process.env.MWP_SUPPORT_ALERT_EMAIL || 'contact@metawebpunks.xyz')
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
}

function label(category: string) {
  return category === 'song_request' ? 'Song request' : category.replace(/_/g, ' ');
}

const SHELL = (inner: string) =>
  `<!DOCTYPE html><html><body style="font-family:Georgia,serif;line-height:1.6;color:#111;">${inner}</body></html>`;

export async function sendTicketAlert(ticket: SupportTicket) {
  const base = publicBase();
  const html = SHELL(`
    <h2>New ${escapeHtml(label(ticket.category))} on metawebpunks.xyz</h2>
    <p><strong>From:</strong> ${escapeHtml(ticket.handle || ticket.email || 'anonymous')}${ticket.userId ? ' (signed in)' : ''}</p>
    <p><strong>Open in admin:</strong> <a href="${base}/admin/?tab=support&amp;ticket=${ticket.id}">${base}/admin/</a></p>
    <hr /><pre style="white-space:pre-wrap;font-family:system-ui,sans-serif">${escapeHtml(ticket.body)}</pre>`);
  const subject = `[Metaweb Punks · ${label(ticket.category)}] ${ticket.subject}`;
  return Promise.all(
    alertRecipients().map((to) => sendEmail({ to, subject, html, replyTo: ticket.email || undefined })),
  );
}

export async function sendTicketAck(ticket: SupportTicket) {
  if (!ticket.email) return { ok: false as const, error: 'ticket_missing_email' };
  const isSong = ticket.category === 'song_request';
  const subject = isSong ? `We got your song request: ${String(ticket.request?.topic || ticket.subject)}` : `We got your message: ${ticket.subject}`;
  const html = SHELL(`
    <p>Hello${ticket.handle ? ` ${escapeHtml(ticket.handle)}` : ''},</p>
    <p>${isSong
      ? 'Thanks for the song idea. A person reads every request. We can\'t promise each one becomes a song, but if yours does, we\'ll email you the link.'
      : 'Thanks for getting in touch. A person will read it and reply.'}</p>
    <p><strong>${escapeHtml(ticket.subject)}</strong></p>
    <p style="margin-top:2em;font-size:12px;color:#666;">Metaweb Punks · ${publicBase()} · reference ${ticket.id}</p>`);
  return sendEmail({ to: ticket.email, subject, html });
}

export async function sendTicketReply(ticket: SupportTicket, subject: string, body: string) {
  if (!ticket.email) return { ok: false as const, error: 'ticket_missing_email' };
  const html = SHELL(`${escapeHtml(body).replace(/\n/g, '<br>\n')}
    <p style="margin-top:2em;font-size:12px;color:#666;">Metaweb Punks · reference ${ticket.id}</p>`);
  return sendEmail({ to: ticket.email, subject, html, text: body });
}
