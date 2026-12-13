/** Which deployment this is. MWP_ENV is set by the PM2 config on each box. */
export type MwpEnv = 'prod' | 'staging' | 'dev';

export function mwpEnv(): MwpEnv {
  const v = String(process.env.MWP_ENV || '').trim().toLowerCase();
  if (v === 'prod' || v === 'production') return 'prod';
  if (v === 'staging') return 'staging';
  return 'dev';
}

export function publicBase(): string {
  const explicit = String(process.env.MWP_PUBLIC_BASE || '').trim();
  if (explicit) return explicit.replace(/\/$/, '');
  if (mwpEnv() === 'staging') return 'https://staging.metawebpunks.xyz';
  if (mwpEnv() === 'prod') return 'https://metawebpunks.xyz';
  return 'http://localhost:3000';
}

export function normStr(value: unknown, max = 8000): string {
  return String(value ?? '').trim().slice(0, max);
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function normEmail(value: unknown): string | null {
  const e = normStr(value, 200).toLowerCase();
  return EMAIL_RE.test(e) ? e : null;
}

export function escapeHtml(text: string): string {
  return String(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
