import { escapeHtml } from '@/lib/env';

/** A small page in the site's colours, for email-link landings (confirm, unsubscribe). */
export function plainPage(title: string, message: string, status = 200) {
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(title)} | Metaweb Punks</title><link rel="stylesheet" href="/styles.css"></head>
<body><main id="main"><section class="pad-hero"><div class="section-inner">
<p class="pad-kicker">Metaweb Punks</p><h1>${escapeHtml(title)}</h1><p class="pad-pitch">${escapeHtml(message)}</p>
<p><a class="btn btn-primary" href="/songs/">Daily Bangers</a></p></div></section></main></body></html>`;
  return new Response(html, { status, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' } });
}
