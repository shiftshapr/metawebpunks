import crypto from 'crypto';
import { db } from '@/lib/db';
import { normStr } from '@/lib/env';

/**
 * Support tickets in Postgres (mwp_support_ticket). Song requests from /request/ are
 * tickets with category song_request and the request JSON kept alongside.
 */
export const SUPPORT_CATEGORIES = ['song_request', 'general', 'technical_support', 'collection'] as const;
export type SupportCategory = (typeof SUPPORT_CATEGORIES)[number];
export const SUPPORT_STATUSES = ['open', 'triaged', 'closed'] as const;
export type SupportStatus = (typeof SUPPORT_STATUSES)[number];
export const SUPPORT_URGENCIES = ['critical', 'blocking', 'non_blocking'] as const;
export type SupportUrgency = (typeof SUPPORT_URGENCIES)[number];
/** Song request outcomes, set by an admin or Hermes. */
export const SONG_OUTCOMES = ['accepted', 'declined', 'made'] as const;
export type SongOutcome = (typeof SONG_OUTCOMES)[number];

export type AgentNote = { id: string; at: string; author: string; kind: string; text: string };
export type DraftReply = {
  subject?: string;
  body?: string;
  updatedAt?: string | null;
  sentAt?: string | null;
  sentBy?: string | null;
};

export interface SupportTicket {
  id: string;
  createdAt: string;
  updatedAt: string;
  status: SupportStatus;
  category: SupportCategory;
  urgency: SupportUrgency;
  subject: string;
  body: string;
  email: string | null;
  handle: string | null;
  userId: string | null;
  pageUrl: string | null;
  request: Record<string, unknown> | null;
  outcome: SongOutcome | null;
  songUrl: string | null;
  agentNotes: AgentNote[];
  draftReply: DraftReply;
  resolution: string | null;
}

function iso(v: unknown): string {
  return v ? new Date(v as string).toISOString() : '';
}

function rowToTicket(r: Record<string, unknown>): SupportTicket {
  return {
    id: String(r.id),
    createdAt: iso(r.created_at),
    updatedAt: iso(r.updated_at),
    status: r.status as SupportStatus,
    category: r.category as SupportCategory,
    urgency: r.urgency as SupportUrgency,
    subject: String(r.subject || ''),
    body: String(r.body || ''),
    email: (r.email as string) || null,
    handle: (r.handle as string) || null,
    userId: (r.user_id as string) || null,
    pageUrl: (r.page_url as string) || null,
    request: (r.request as Record<string, unknown>) || null,
    outcome: (r.outcome as SongOutcome) || null,
    songUrl: (r.song_url as string) || null,
    agentNotes: Array.isArray(r.agent_notes) ? (r.agent_notes as AgentNote[]) : [],
    draftReply: (r.draft_reply as DraftReply) || {},
    resolution: (r.resolution as string) || null,
  };
}

export function publicTicketSummary(t: SupportTicket) {
  return {
    id: t.id,
    createdAt: t.createdAt,
    updatedAt: t.updatedAt,
    status: t.status,
    category: t.category,
    subject: t.subject,
    outcome: t.outcome,
    songUrl: t.songUrl,
  };
}

export type CreateTicketInput = {
  category: string;
  urgency?: string;
  subject: string;
  body: string;
  email?: string | null;
  handle?: string | null;
  userId?: string | null;
  pageUrl?: string | null;
  request?: Record<string, unknown> | null;
};

export type StoreResult<T> = { ok: true; value: T } | { ok: false; error: string };

export async function createTicket(input: CreateTicketInput): Promise<StoreResult<SupportTicket>> {
  const category = normStr(input.category, 40) as SupportCategory;
  const urgency = (normStr(input.urgency, 20) || 'non_blocking') as SupportUrgency;
  if (!SUPPORT_CATEGORIES.includes(category)) return { ok: false, error: 'invalid_category' };
  if (!SUPPORT_URGENCIES.includes(urgency)) return { ok: false, error: 'invalid_urgency' };
  const subject = normStr(input.subject, 200);
  const body = normStr(input.body, 8000);
  if (!subject) return { ok: false, error: 'subject_required' };
  if (!body) return { ok: false, error: 'body_required' };
  const pool = await db();
  if (!pool) return { ok: false, error: 'database_unavailable' };
  const res = await pool.query(
    `INSERT INTO mwp_support_ticket (id, category, urgency, subject, body, email, handle, user_id, page_url, request)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10::jsonb) RETURNING *`,
    [
      crypto.randomUUID(),
      category,
      urgency,
      subject,
      body,
      normStr(input.email, 200).toLowerCase() || null,
      normStr(input.handle, 80) || null,
      normStr(input.userId, 128) || null,
      normStr(input.pageUrl, 500) || null,
      input.request ? JSON.stringify(input.request) : null,
    ],
  );
  return { ok: true, value: rowToTicket(res.rows[0]) };
}

export async function readTicket(id: string): Promise<SupportTicket | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const pool = await db();
  if (!pool) return null;
  const res = await pool.query('SELECT * FROM mwp_support_ticket WHERE id = $1', [id]);
  return res.rows[0] ? rowToTicket(res.rows[0]) : null;
}

export async function searchTickets(filters: {
  q?: string;
  category?: string;
  status?: string;
  userId?: string;
  limit?: number;
  offset?: number;
} = {}): Promise<{ total: number; tickets: SupportTicket[] }> {
  const pool = await db();
  if (!pool) return { total: 0, tickets: [] };
  const where: string[] = [];
  const args: unknown[] = [];
  const add = (sql: string, v: unknown) => {
    args.push(v);
    where.push(sql.replace('?', `$${args.length}`));
  };
  const category = normStr(filters.category, 40);
  const status = normStr(filters.status, 20);
  if (category && (SUPPORT_CATEGORIES as readonly string[]).includes(category)) add('category = ?', category);
  if (status && (SUPPORT_STATUSES as readonly string[]).includes(status)) add('status = ?', status);
  if (filters.userId) add('user_id = ?', normStr(filters.userId, 128));
  const q = normStr(filters.q, 200);
  if (q) add(`(subject || ' ' || body || ' ' || coalesce(email,'') || ' ' || coalesce(handle,'')) ILIKE ?`, `%${q}%`);
  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const limit = Math.min(200, Math.max(1, Number(filters.limit) || 50));
  const offset = Math.max(0, Number(filters.offset) || 0);
  const total = await pool.query(`SELECT count(*)::int AS n FROM mwp_support_ticket ${whereSql}`, args);
  const rows = await pool.query(
    `SELECT * FROM mwp_support_ticket ${whereSql}
     ORDER BY (status = 'closed'), CASE urgency WHEN 'critical' THEN 0 WHEN 'blocking' THEN 1 ELSE 2 END, created_at DESC
     LIMIT ${limit} OFFSET ${offset}`,
    args,
  );
  return { total: total.rows[0].n, tickets: rows.rows.map(rowToTicket) };
}

export type TicketPatch = {
  status?: string;
  outcome?: string | null;
  songUrl?: string | null;
  resolution?: string | null;
  draftReply?: { subject?: string; body?: string };
  note?: { text?: string; kind?: string; author?: string };
};

export async function patchTicket(id: string, patch: TicketPatch, actor: string): Promise<StoreResult<SupportTicket>> {
  const ticket = await readTicket(id);
  if (!ticket) return { ok: false, error: 'not_found' };
  const pool = (await db())!;
  if (patch.status != null) {
    const s = normStr(patch.status, 20) as SupportStatus;
    if (!SUPPORT_STATUSES.includes(s)) return { ok: false, error: 'invalid_status' };
    ticket.status = s;
  }
  if (patch.outcome !== undefined) {
    const o = normStr(patch.outcome, 20) as SongOutcome;
    if (o && !SONG_OUTCOMES.includes(o)) return { ok: false, error: 'invalid_outcome' };
    ticket.outcome = o || null;
  }
  if (patch.songUrl !== undefined) {
    const url = normStr(patch.songUrl, 500);
    if (url && !/^https?:\/\//i.test(url)) return { ok: false, error: 'invalid_song_url' };
    ticket.songUrl = url || null;
  }
  if (patch.resolution !== undefined) ticket.resolution = normStr(patch.resolution, 4000) || null;
  if (patch.draftReply) {
    if (patch.draftReply.subject != null) ticket.draftReply.subject = normStr(patch.draftReply.subject, 200);
    if (patch.draftReply.body != null) ticket.draftReply.body = normStr(patch.draftReply.body, 8000);
    ticket.draftReply.updatedAt = new Date().toISOString();
  }
  if (patch.note) {
    const text = normStr(patch.note.text, 8000);
    if (!text) return { ok: false, error: 'note_text_required' };
    ticket.agentNotes.push({
      id: crypto.randomUUID(),
      at: new Date().toISOString(),
      author: normStr(patch.note.author, 80) || actor,
      kind: normStr(patch.note.kind, 30) || 'note',
      text,
    });
  }
  const res = await pool.query(
    `UPDATE mwp_support_ticket SET status=$2, outcome=$3, song_url=$4, resolution=$5, draft_reply=$6::jsonb,
       agent_notes=$7::jsonb, updated_at=now() WHERE id=$1 RETURNING *`,
    [
      id,
      ticket.status,
      ticket.outcome,
      ticket.songUrl,
      ticket.resolution,
      JSON.stringify(ticket.draftReply),
      JSON.stringify(ticket.agentNotes),
    ],
  );
  return { ok: true, value: rowToTicket(res.rows[0]) };
}

export async function markReplySent(id: string, sentBy: string, subject: string): Promise<SupportTicket | null> {
  const ticket = await readTicket(id);
  if (!ticket) return null;
  const now = new Date().toISOString();
  ticket.draftReply = { ...ticket.draftReply, sentAt: now, sentBy };
  ticket.agentNotes.push({ id: crypto.randomUUID(), at: now, author: sentBy, kind: 'reply_sent', text: `Reply sent to ${ticket.email}: ${subject}` });
  const pool = (await db())!;
  const res = await pool.query(
    `UPDATE mwp_support_ticket SET draft_reply=$2::jsonb, agent_notes=$3::jsonb,
       status = CASE WHEN status = 'open' THEN 'triaged' ELSE status END, updated_at=now()
     WHERE id=$1 RETURNING *`,
    [id, JSON.stringify(ticket.draftReply), JSON.stringify(ticket.agentNotes)],
  );
  return rowToTicket(res.rows[0]);
}
