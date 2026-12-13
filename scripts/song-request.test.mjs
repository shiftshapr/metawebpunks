import test from 'node:test';
import assert from 'node:assert/strict';
import { parseSongRequest, songRequestBrief, songRequestSubject } from '../src/lib/song-request.ts';

test('a topic and the public-use box are required', () => {
  assert.equal(parseSongRequest({ public_ok: true }).ok, false);
  assert.equal(parseSongRequest({ topic: 'x' }).error, 'public_ok_required');
  assert.equal(parseSongRequest({ topic: 'x', public_ok: 'yes' }).ok, false);
});

test('fields are trimmed, capped and cleaned', () => {
  const r = parseSongRequest({
    topic: '  Library open late  ',
    public_ok: true,
    source: 'javascript:alert(1)',
    email: ' Fan@Example.COM ',
    genres: [{ genre: 'Go-go', pct: 60.4 }, { genre: 'Punk', pct: 400 }, { genre: 'Funk' }, { genre: 'Extra' }],
    hook: 'h'.repeat(500),
  });
  assert.ok(r.ok);
  assert.equal(r.request.topic, 'Library open late');
  assert.equal(r.request.source, null);
  assert.equal(r.request.email, 'fan@example.com');
  assert.deepEqual(r.request.genres, [{ genre: 'Go-go', pct: 60 }, { genre: 'Punk', pct: 100 }, { genre: 'Funk', pct: null }]);
  assert.equal(r.request.hook.length, 60);
});

test('a bad email is refused', () => {
  assert.equal(parseSongRequest({ topic: 'x', public_ok: true, email: 'nope' }).error, 'invalid_email');
});

test('the brief matches the page layout', () => {
  const r = parseSongRequest({ topic: 'Night buses', public_ok: true, name: 'Ana', credit: false, voice: 'Instrumental (no vocals)' });
  const brief = songRequestBrief(r.request);
  assert.match(brief, /^SONG REQUEST\nTopic: Night buses\n/);
  assert.match(brief, /Genres: band's choice/);
  assert.match(brief, /Voice: Instrumental \(no vocals\)\n/);
  assert.match(brief, /Requested by: Ana \(no credit\)/);
  assert.equal(songRequestSubject(r.request), 'Song request: Night buses');
});
