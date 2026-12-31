import pg from 'pg';

/**
 * Postgres for admin, support and broadcast (database `metawebpunks` on each box).
 * The schema is created on first use, as on desirableproperties.org. Without
 * MWP_DATABASE_URL the static site still works; the APIs that need data answer 503.
 */
const SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS mwp_admin_user (
  email TEXT PRIMARY KEY,
  added_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  added_by TEXT
);

CREATE TABLE IF NOT EXISTS mwp_support_ticket (
  id UUID PRIMARY KEY,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  status TEXT NOT NULL DEFAULT 'open',
  category TEXT NOT NULL DEFAULT 'general',
  urgency TEXT NOT NULL DEFAULT 'non_blocking',
  subject TEXT NOT NULL,
  body TEXT NOT NULL DEFAULT '',
  email TEXT,
  handle TEXT,
  user_id TEXT,
  page_url TEXT,
  request JSONB,
  outcome TEXT,
  song_url TEXT,
  agent_notes JSONB NOT NULL DEFAULT '[]'::jsonb,
  draft_reply JSONB NOT NULL DEFAULT '{}'::jsonb,
  resolution TEXT
);
CREATE INDEX IF NOT EXISTS mwp_support_ticket_created ON mwp_support_ticket (created_at DESC);
CREATE INDEX IF NOT EXISTS mwp_support_ticket_user ON mwp_support_ticket (user_id);

CREATE TABLE IF NOT EXISTS mwp_subscriber (
  email TEXT PRIMARY KEY,
  status TEXT NOT NULL DEFAULT 'pending',
  token TEXT NOT NULL UNIQUE,
  source TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  confirmed_at TIMESTAMPTZ,
  unsubscribed_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS mwp_broadcast_log (
  id UUID PRIMARY KEY,
  subject TEXT NOT NULL,
  html TEXT NOT NULL DEFAULT '',
  sent_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  sent_by TEXT,
  test_mode BOOLEAN NOT NULL DEFAULT false,
  recipient_count INTEGER NOT NULL DEFAULT 0,
  success_count INTEGER NOT NULL DEFAULT 0,
  failure_count INTEGER NOT NULL DEFAULT 0,
  recipients JSONB NOT NULL DEFAULT '[]'::jsonb
);
CREATE INDEX IF NOT EXISTS mwp_broadcast_log_sent ON mwp_broadcast_log (sent_at DESC);
`;

let pool: pg.Pool | null = null;
let ready: Promise<pg.Pool | null> | null = null;

export function databaseUrl(): string {
  return String(process.env.MWP_DATABASE_URL || process.env.DATABASE_URL || '').trim();
}

export function isDatabaseConfigured(): boolean {
  return Boolean(databaseUrl());
}

export async function db(): Promise<pg.Pool | null> {
  const url = databaseUrl();
  if (!url) return null;
  if (!ready) {
    ready = (async () => {
      pool = new pg.Pool({ connectionString: url, max: 5 });
      await pool.query(SCHEMA_SQL);
      return pool;
    })().catch((err) => {
      console.error('[mwp-db] schema setup failed', err);
      ready = null;
      return null;
    });
  }
  return ready;
}
