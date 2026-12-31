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
    } else setMsg({ text: d.message || 'Could not send. Email contact@metawebpunks.xyz instead.', err: true });
  };

  return (
    <section>
      <h1>Support</h1>
      <p className="muted">
        Questions about the songs, the collection or the site. Want a song written? Use <a href="/request/">Request a song</a>.
      </p>
      <div className="split" style={{ marginTop: '1.5rem' }}>
        <form className="box" onSubmit={submit}>
          {!user ? (
            <>
              <label>Name or handle (optional)<input value={form.name} onChange={set('name')} maxLength={60} /></label>
              <label>Email, so we can reply<input type="email" required value={form.email} onChange={set('email')} maxLength={120} /></label>
            </>
          ) : (
            <SignedInAs />
          )}
          <label>
            Topic
            <select value={form.category} onChange={set('category')}>
              <option value="general">General question</option>
              <option value="collection">The collection (ordinals, allow list)</option>
              <option value="technical_support">Something on the site is broken</option>
            </select>
          </label>
          <label>Subject<input required value={form.subject} onChange={set('subject')} maxLength={200} /></label>
          <label>Message<textarea required value={form.body} onChange={set('body')} maxLength={8000} /></label>
          <div className="hp" aria-hidden="true">
            <label>Website<input tabIndex={-1} autoComplete="off" value={form.website} onChange={set('website')} /></label>
          </div>
          <button className="btn btn-primary" type="submit" disabled={busy}>{busy ? 'Sending…' : 'Send'}</button>
          {msg ? <p className={msg.err ? 'msg err' : 'msg'}>{msg.text}</p> : null}
        </form>
        <div className="box">
          <h3 style={{ marginTop: 0 }}>Your requests</h3>
          {!checked ? null : user ? (
            mine.length ? (
              <table className="simple">
                <tbody>
                  {mine.map((t) => (
                    <tr key={t.id}>
                      <td>{new Date(t.createdAt).toLocaleDateString()}</td>
                      <td>{t.subject}</td>
                      <td>{t.outcome === 'made' && t.songUrl ? <a href={t.songUrl}>Listen</a> : t.outcome || t.status}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <p className="muted">Nothing yet.</p>
            )
          ) : (
            <>
              <p className="muted">Sign in to see your messages and song requests in one place. You don't need to sign in to send one.</p>
              <SignInButton />
            </>
          )}
        </div>
      </div>
    </section>
  );
}
