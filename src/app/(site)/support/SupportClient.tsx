'use client';

import { useEffect, useState } from 'react';
import { SignInButton, SignedInAs } from '@/components/SignInGate';
import { useAuth } from '@/lib/auth-context';

type Mine = { id: string; createdAt: string; status: string; category: string; subject: string; outcome: string | null; songUrl: string | null };

export function SupportClient() {
  const { user, checked } = useAuth();
  const [form, setForm] = useState({ name: '', email: '', category: 'general', subject: '', body: '', website: '' });
  const [msg, setMsg] = useState<{ text: string; err?: boolean } | null>(null);
  const [busy, setBusy] = useState(false);
  const [mine, setMine] = useState<Mine[]>([]);

  useEffect(() => {
    if (!user) return;
    void fetch('/api/support/tickets/', { credentials: 'include' })
      .then((r) => r.json())
      .then((d) => d.ok && setMine(d.tickets));
  }, [user]);

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    const res = await fetch('/api/support/tickets/', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...form, pageUrl: document.referrer || '' }),
    });
    const d = await res.json().catch(() => ({}));
    setBusy(false);
    if (d.ok) {
      setMsg({ text: 'Sent. We emailed you a copy and will reply soon.' });
      setForm((f) => ({ ...f, subject: '', body: '' }));
      if (d.ticket) setMine((m) => [d.ticket, ...m]);
    } else setMsg({ text: d.message || 'Could not send. Email howdy@metawebpunks.com instead.', err: true });
  };

  return (
    <>
      <section className="ask help">
        <div className="wrap">
          <div>
            <h1>Need a hand?</h1>
            <p className="lead">
              Ask us about the songs, the collection or the site, and we&apos;ll write back. Want a song written? Use{' '}
              <a href="/request/">Request a song</a>.
            </p>
          </div>
          <img src="/assets/home/bass-whole.webp" alt="" />
        </div>
      </section>
      <section className="desk help-desk">
        <div className="wrap req">
          <form onSubmit={submit}>
            <fieldset>
              <legend>Your message</legend>
              {!user ? (
                <div className="row2">
                  <div className="f">
                    <label htmlFor="s-name">Name or handle (optional)</label>
                    <input type="text" id="s-name" value={form.name} onChange={set('name')} maxLength={60} />
                  </div>
                  <div className="f">
                    <label htmlFor="s-email">Email, so we can reply</label>
                    <input type="email" id="s-email" required value={form.email} onChange={set('email')} maxLength={120} />
                  </div>
                </div>
              ) : (
                <SignedInAs />
              )}
              <div className="f">
                <label htmlFor="s-topic">Topic</label>
                <select id="s-topic" value={form.category} onChange={set('category')}>
                  <option value="general">General question</option>
                  <option value="collection">The collection (ordinals, allow list)</option>
                  <option value="technical_support">Something on the site is broken</option>
                </select>
              </div>
              <div className="f">
                <label htmlFor="s-subject">Subject</label>
                <input type="text" id="s-subject" required value={form.subject} onChange={set('subject')} maxLength={200} />
              </div>
              <div className="f">
                <label htmlFor="s-body">Message</label>
                <textarea id="s-body" required value={form.body} onChange={set('body')} maxLength={8000} />
              </div>
              <div className="hp" aria-hidden="true">
                <label>Website<input tabIndex={-1} autoComplete="off" value={form.website} onChange={set('website')} /></label>
              </div>
              <button className="btn btn-ink" type="submit" disabled={busy}>{busy ? 'Sending…' : 'Send message'}</button>
              <p className={msg?.err ? 'msg err' : 'msg'} role="status">{msg?.text}</p>
            </fieldset>
          </form>
          <aside className="req-side">
            <h2>Your requests</h2>
            {!checked ? null : user ? (
              mine.length ? (
                <ul className="mine">
                  {mine.map((t) => (
                    <li key={t.id}>
                      <strong>{t.subject}</strong>
                      <span>
                        {new Date(t.createdAt).toLocaleDateString()},{' '}
                        {t.outcome === 'made' && t.songUrl ? <a href={t.songUrl}>listen to the song</a> : (t.outcome || t.status).replace(/_/g, ' ')}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="hint">Nothing yet.</p>
              )
            ) : (
              <>
                <p className="hint">Sign in to see your messages and song requests in one place. You don&apos;t need to sign in to send one.</p>
                <SignInButton />
              </>
            )}
          </aside>
        </div>
      </section>
    </>
  );
}
