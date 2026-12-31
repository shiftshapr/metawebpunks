const fs = require('fs');
const path = require('path');

/** Secrets live in .env.local next to this file on each box (never committed). */
function loadEnvLocal() {
  const file = path.join(__dirname, '.env.local');
  const env = {};
  if (!fs.existsSync(file)) return env;
  for (const line of fs.readFileSync(file, 'utf8').split('\n')) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const idx = trimmed.indexOf('=');
    if (idx <= 0) continue;
    let value = trimmed.slice(idx + 1).trim();
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) value = value.slice(1, -1);
    env[trimmed.slice(0, idx).trim()] = value;
  }
  return env;
}

/** Keys passed through from .env.local when set. */
const SECRET_KEYS = [
  'AUTH_SESSION_SECRET',
  'MWP_DATABASE_URL',
  'RESEND_API_KEY',
  'MWP_MAIL_FROM',
  'MWP_ADMIN_EMAILS',
  'MWP_SUPPORT_ALERT_EMAIL',
  'MWP_HERMES_API_KEY',
  'GOVHUB_INTERNAL_BASE_URL',
  'MWP_FLAG_SONG_REQUESTS',
  'MWP_FLAG_SONG_SIGNUP',
  'MWP_FLAG_SUPPORT_PAGE',
];

function app({ name, port, env }) {
  const local = loadEnvLocal();
  const secrets = {};
  for (const k of SECRET_KEYS) if (local[k]) secrets[k] = local[k];
  return {
    name,
    cwd: __dirname,
    script: 'node_modules/next/dist/bin/next',
    // Loopback only: nginx fronts the site, so 0.0.0.0 would expose it on the public IP without TLS.
    args: `start -p ${local.PORT || port} -H 127.0.0.1`,
    env: { NODE_ENV: 'production', ...env, ...secrets },
    max_memory_restart: '384M',
  };
}

module.exports = { app };
