import test from 'node:test';
import assert from 'node:assert/strict';
import { flagEnabled, parsePreviewCookie } from '../src/lib/flags.ts';

function withEnv(vars, fn) {
  const old = {};
  for (const k of Object.keys(vars)) { old[k] = process.env[k]; if (vars[k] == null) delete process.env[k]; else process.env[k] = vars[k]; }
  try { fn(); } finally { for (const k of Object.keys(old)) { if (old[k] == null) delete process.env[k]; else process.env[k] = old[k]; } }
}

test('beta features are on in staging and off in prod', () => {
  withEnv({ MWP_ENV: 'staging', MWP_FLAG_SONG_REQUESTS: null }, () => assert.equal(flagEnabled('song_requests'), true));
  withEnv({ MWP_ENV: 'prod', MWP_FLAG_SONG_REQUESTS: null }, () => assert.equal(flagEnabled('song_requests'), false));
});

test('prod ignores the preview cookie', () => {
  withEnv({ MWP_ENV: 'prod', MWP_FLAG_SONG_REQUESTS: null }, () => assert.equal(flagEnabled('song_requests', 'all'), false));
});

test('a server override wins both ways', () => {
  withEnv({ MWP_ENV: 'prod', MWP_FLAG_SONG_REQUESTS: 'on' }, () => assert.equal(flagEnabled('song_requests'), true));
  withEnv({ MWP_ENV: 'staging', MWP_FLAG_SONG_REQUESTS: 'off' }, () => assert.equal(flagEnabled('song_requests', 'all'), false));
});

test('the preview cookie only keeps known flags', () => {
  assert.deepEqual([...parsePreviewCookie('song_signup, bogus,ALL')], ['song_signup', 'all']);
});
