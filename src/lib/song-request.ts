/**
 * A song request from /request/: the page posts its form as JSON (version 1). This module
 * checks it and turns it into the ticket subject and the brief the band works from.
 * Pure, so scripts/song-request.test.mjs can test it without a server.
 */
export type GenreShare = { genre: string; pct: number | null };

export type SongRequest = {
  version: 1;
  topic: string;
  source: string | null;
  stance: string | null;
  hook: string | null;
  story: string | null;
  genres: GenreShare[];
  moods: string[];
  voice: string;
  crowd: boolean;
  tempo: string;
  language: string;
  avoid: string | null;
  for: string | null;
  name: string | null;
  credit: boolean;
  email: string | null;
  public_ok: boolean;
};

function str(v: unknown, max: number): string {
  return String(v ?? '').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').trim().slice(0, max);
}

function opt(v: unknown, max: number): string | null {
  return str(v, max) || null;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export type ParseResult = { ok: true; request: SongRequest } | { ok: false; error: string; message: string };

export function parseSongRequest(input: unknown): ParseResult {
  const o = (input && typeof input === 'object' ? input : {}) as Record<string, unknown>;
  const topic = str(o.topic, 160);
  if (!topic) return { ok: false, error: 'topic_required', message: 'Add a topic first.' };
  if (o.public_ok !== true) {
    return { ok: false, error: 'public_ok_required', message: 'Please tick the box about public use.' };
  }
  let source = opt(o.source, 500);
  if (source && !/^https?:\/\//i.test(source)) source = null;
  const email = opt(o.email, 120)?.toLowerCase() ?? null;
  if (email && !EMAIL_RE.test(email)) {
    return { ok: false, error: 'invalid_email', message: 'That email address does not look right.' };
  }
  const genres: GenreShare[] = (Array.isArray(o.genres) ? o.genres : [])
    .slice(0, 3)
    .map((g) => {
      const r = (g && typeof g === 'object' ? g : {}) as Record<string, unknown>;
      const pct = typeof r.pct === 'number' && Number.isFinite(r.pct) ? Math.max(0, Math.min(100, Math.round(r.pct))) : null;
      return { genre: str(r.genre, 40), pct };
    })
    .filter((g) => g.genre);
  const moods = (Array.isArray(o.moods) ? o.moods : []).slice(0, 8).map((m) => str(m, 30)).filter(Boolean);
  return {
    ok: true,
    request: {
      version: 1,
      topic,
      source,
      stance: opt(o.stance, 160),
      hook: opt(o.hook, 60),
      story: opt(o.story, 600),
      genres,
      moods,
      voice: str(o.voice, 40) || "Band's choice",
      crowd: o.crowd !== false,
      tempo: str(o.tempo, 40) || "Band's choice",
      language: str(o.language, 60) || 'English',
      avoid: opt(o.avoid, 160),
      for: opt(o.for, 120),
      name: opt(o.name, 60),
      credit: o.credit !== false,
      email,
      public_ok: true,
    },
  };
}

export function songRequestSubject(r: SongRequest): string {
  return `Song request: ${r.topic}`.slice(0, 200);
}

/** Same layout as the brief the page shows, so the admin reads what the requester saw. */
export function songRequestBrief(r: SongRequest): string {
  const lines: string[] = ['SONG REQUEST', `Topic: ${r.topic}`];
  if (r.source) lines.push(`Source: ${r.source}`);
  if (r.stance) lines.push(`Make inevitable: ${r.stance}`);
  if (r.hook) lines.push(`Hook idea: ${r.hook}`);
  if (r.story) lines.push(`Story details: ${r.story}`);
  lines.push(
    `Genres: ${r.genres.length ? r.genres.map((g) => (g.pct != null ? `${g.genre} ${g.pct}%` : g.genre)).join(', ') : "band's choice"}`,
  );
  lines.push(`Mood: ${r.moods.length ? r.moods.join(', ') : "band's choice"}`);
  const crowd = r.crowd && !/instrumental/i.test(r.voice) ? ', crowd call-and-response on the hook' : '';
  lines.push(`Voice: ${r.voice}${crowd}`);
  lines.push(`Tempo: ${r.tempo}`);
  lines.push(`Language: ${r.language}`);
  if (r.avoid) lines.push(`Avoid: ${r.avoid}`);
  if (r.for) lines.push(`For: ${r.for}`);
  if (r.name) lines.push(`Requested by: ${r.name}${r.credit ? ' (credit OK)' : ' (no credit)'}`);
  if (r.email) lines.push(`Notify: ${r.email}`);
  lines.push('Public use OK: yes');
  return lines.join('\n');
}
