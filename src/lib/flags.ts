/**
 * Beta flags (estate pattern from desirableproperties.org): a feature is on in staging and
 * off in production until it is released. Order of precedence:
 *   1. MWP_FLAG_<NAME>=on|off in the server environment (either box),
 *   2. on staging only, ?preview=<name> (or ?preview=all) sets a cookie that turns it on,
 *   3. the flag's staging default in staging and dev; always off in prod.
 * Edge-safe: no Node imports, so middleware can use it.
 */
export const BETA_FLAGS = {
  song_requests: {
    about: 'Request a song sends a ticket to the admin queue (off: the page opens an email instead)',
    staging: true,
  },
  song_signup: { about: 'Sign up for an email when a new daily song is out', staging: true },
  support_page: { about: 'The /support/ page and its link in the footer', staging: true },
} as const satisfies Record<string, { about: string; staging: boolean }>;

export type BetaFlag = keyof typeof BETA_FLAGS;

export const PREVIEW_COOKIE = 'mwp_preview';

export function isBetaFlag(name: string): name is BetaFlag {
  return Object.prototype.hasOwnProperty.call(BETA_FLAGS, name);
}

function envName(): 'prod' | 'staging' | 'dev' {
  const v = String(process.env.MWP_ENV || '').trim().toLowerCase();
  if (v === 'prod' || v === 'production') return 'prod';
  if (v === 'staging') return 'staging';
  return 'dev';
}

export function parsePreviewCookie(raw: string | undefined | null): Set<string> {
  return new Set(
    String(raw || '')
      .split(',')
      .map((s) => s.trim().toLowerCase())
      .filter((s) => s === 'all' || isBetaFlag(s)),
  );
}

export function flagEnabled(flag: BetaFlag, previewCookie?: string | null): boolean {
  const override = String(process.env[`MWP_FLAG_${flag.toUpperCase()}`] || '').trim().toLowerCase();
  if (override === 'on' || override === 'true' || override === '1') return true;
  if (override === 'off' || override === 'false' || override === '0') return false;
  const env = envName();
  if (env !== 'prod') {
    const preview = parsePreviewCookie(previewCookie);
    if (preview.has('all') || preview.has(flag)) return true;
    return BETA_FLAGS[flag].staging;
  }
  return false;
}

export function allFlags(previewCookie?: string | null): Record<BetaFlag, boolean> {
  const out = {} as Record<BetaFlag, boolean>;
  for (const name of Object.keys(BETA_FLAGS) as BetaFlag[]) out[name] = flagEnabled(name, previewCookie);
  return out;
}

/** Only staging accepts ?preview= (production ignores it, so a link can't switch prod features on). */
export function previewAllowed(): boolean {
  return envName() === 'staging';
}
