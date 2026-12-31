'use client';

import { useCallback, useEffect, useState } from 'react';
import { api } from './AdminClient';

type LogRow = { id: string; subject: string; sentAt: string; sentBy: string; testMode: boolean; recipientCount: number; successCount: number; failureCount: number };
type Counts = { pending: number; confirmed: number; unsubscribed: number };

export function BroadcastPanel() {
  const [counts, setCounts] = useState<Counts | null>(null);
  const [log, setLog] = useState<LogRow[]>([]);
  const [subject, setSubject] = useState('');
  const [html, setHtml] = useState('');
  const [testEmail, setTestEmail] = useState('');
  const [confirmText, setConfirmText] = useState('');
  const [title, setTitle] = useState('');
  const [slug, setSlug] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');

  const load = useCallback(async () => {
    const d = await api<{ subscribers: Counts; log: LogRow[] }>('/api/admin/broadcast/');
    if (d.subscribers) setCounts(d.subscribers);
    if (d.log) setLog(d.log);
  }, []);
  useEffect(() => {
    void load();
  }, [load]);

  const template = async () => {
    const d = await api<{ subject: string; html: string }>('/api/admin/broadcast/template/', { method: 'POST', body: JSON.stringify({ title, slug }) });
    if (d.ok) {
      setSubject(d.subject);
      setHtml(d.html);
    }
  };

  const send = async (test: boolean) => {
    setBusy(true);
    setMsg(test ? 'Sending test…' : 'Sending…');
    const d = await api<{ successCount: number; failureCount: number }>('/api/admin/broadcast/', {
      method: 'POST',
      body: JSON.stringify({ subject, html, testEmail: test ? testEmail : undefined, confirm: test ? undefined : confirmText }),
    });
    setBusy(false);
    setMsg(d.ok ? `Sent: ${d.successCount} delivered to Resend, ${d.failureCount} failed.` : d.message || 'Not sent.');
    if (d.ok && !test) setConfirmText('');
    void load();
  };

  return (
    <div className="panel">
      <div className="box">
        <p>
          Subscribers: <strong>{counts?.confirmed ?? '…'}</strong> confirmed
          <span className="muted"> · {counts?.pending ?? 0} waiting to confirm · {counts?.unsubscribed ?? 0} unsubscribed</span>
        </p>
        <p className="muted">People sign up on the site and confirm by email. Every message gets a one-click unsubscribe link and header.</p>
      </div>
      <div className="box">
        <h3 style={{ marginTop: 0 }}>New daily song</h3>
        <div className="row">
          <input placeholder="Song title" value={title} onChange={(e) => setTitle(e.target.value)} />
          <input placeholder="Pad folder, e.g. 2026-12-12_ask-me-first" value={slug} onChange={(e) => setSlug(e.target.value)} />
          <button className="copy-btn" type="button" onClick={template} disabled={!title || !slug}>Fill in draft</button>
        </div>
      </div>
      <div className="box">
        <label>Subject<input value={subject} onChange={(e) => setSubject(e.target.value)} /></label>
        <label>
          Message (HTML: p, a, h2, img, lists)
          <textarea value={html} onChange={(e) => setHtml(e.target.value)} style={{ minHeight: '12rem', fontFamily: 'monospace' }} />
        </label>
        <div className="row">
          <input type="email" placeholder="Test address" value={testEmail} onChange={(e) => setTestEmail(e.target.value)} />
          <button className="copy-btn" type="button" disabled={busy || !testEmail || !subject || !html} onClick={() => send(true)}>Send test</button>
        </div>
        <div className="row" style={{ marginTop: '.8rem' }}>
          <input placeholder="Type SEND" value={confirmText} onChange={(e) => setConfirmText(e.target.value)} style={{ width: '8rem' }} />
          <button className="btn btn-primary btn-small" type="button" disabled={busy || confirmText !== 'SEND' || !subject || !html} onClick={() => send(false)}>
            Send to {counts?.confirmed ?? 0} subscribers
          </button>
        </div>
        <p className="msg">{msg}</p>
      </div>
      <div className="box">
        <h3 style={{ marginTop: 0 }}>Sent</h3>
        <table className="simple">
          <tbody>
            {log.map((r) => (
              <tr key={r.id}>
                <td>{new Date(r.sentAt).toLocaleString()}</td>
                <td>{r.testMode ? <span className="pill">test</span> : null}{r.subject}</td>
                <td>{r.successCount}/{r.recipientCount}</td>
                <td className="muted">{r.sentBy}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
