'use client';

import { useCallback, useEffect, useState } from 'react';
import type { SupportTicket } from '@/lib/support-store';
import { api } from './AdminClient';

const FILTERS = [
  { id: 'song_request', label: 'Songs' },
  { id: '', label: 'All' },
  { id: 'general', label: 'General' },
  { id: 'technical_support', label: 'Technical' },
  { id: 'collection', label: 'Collection' },
];

function when(iso: string) {
  return new Date(iso).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
}

export function SupportPanel() {
  const [category, setCategory] = useState('song_request');
  const [status, setStatus] = useState('');
  const [q, setQ] = useState('');
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [total, setTotal] = useState(0);
  const [selected, setSelected] = useState<SupportTicket | null>(null);
  const [err, setErr] = useState('');

  const load = useCallback(async () => {
    const p = new URLSearchParams();
    if (category) p.set('category', category);
    if (status) p.set('status', status);
    if (q) p.set('q', q);
    const d = await api<{ tickets: SupportTicket[]; total: number }>(`/api/support/admin/tickets/?${p}`);
    if (!d.ok) {
      setErr(d.message || d.error || 'Could not load tickets.');
      return;
    }
    setErr('');
    setTickets(d.tickets);
    setTotal(d.total);
  }, [category, status, q]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get('ticket');
    if (id) void api<{ ticket: SupportTicket }>(`/api/support/admin/tickets/${id}/`).then((d) => d.ticket && setSelected(d.ticket));
  }, []);

  const onSaved = (t: SupportTicket) => {
    setSelected(t);
    setTickets((list) => list.map((x) => (x.id === t.id ? t : x)));
  };

  return (
    <div className="panel">
      <div className="row">
        {FILTERS.map((f) => (
          <button key={f.id || 'all'} type="button" className={category === f.id ? 'btn btn-primary btn-small' : 'copy-btn'} onClick={() => setCategory(f.id)}>
            {f.label}
          </button>
        ))}
        <select value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Status">
          <option value="">Any status</option>
          <option value="open">Open</option>
          <option value="triaged">Triaged</option>
          <option value="closed">Closed</option>
        </select>
        <input type="search" placeholder="Search" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      {err ? <p className="msg err">{err}</p> : null}
      <div className="split">
        <div className="ticket-list">
          <p className="muted">{total} ticket{total === 1 ? '' : 's'}</p>
          {tickets.map((t) => (
            <button key={t.id} type="button" className="ticket-item" aria-current={selected?.id === t.id} onClick={() => setSelected(t)}>
              <span className={t.category === 'song_request' ? 'pill song' : 'pill'}>{t.category === 'song_request' ? 'song' : t.category.replace(/_/g, ' ')}</span>
              <span className="pill">{t.status}</span>
              {t.outcome ? <span className="pill">{t.outcome}</span> : null}
              <div>{t.subject}</div>
              <div className="muted" style={{ fontSize: '.8rem' }}>{when(t.createdAt)} · {t.handle || t.email || 'anonymous'}</div>
            </button>
          ))}
        </div>
        <div>{selected ? <TicketDetail key={selected.id} ticket={selected} onSaved={onSaved} /> : <p className="muted">Pick a ticket.</p>}</div>
      </div>
    </div>
  );
}

function TicketDetail({ ticket, onSaved }: { ticket: SupportTicket; onSaved: (t: SupportTicket) => void }) {
  const [songUrl, setSongUrl] = useState(ticket.songUrl || '');
  const [note, setNote] = useState('');
  const [subject, setSubject] = useState(ticket.draftReply.subject || `Re: ${ticket.subject}`);
  const [body, setBody] = useState(ticket.draftReply.body || '');
  const [msg, setMsg] = useState('');
  const isSong = ticket.category === 'song_request';

  const patch = async (p: Record<string, unknown>, done = 'Saved.') => {
    const d = await api<{ ticket: SupportTicket }>(`/api/support/admin/tickets/${ticket.id}/`, { method: 'PATCH', body: JSON.stringify(p) });
    setMsg(d.ok ? done : d.message || 'Could not save.');
    if (d.ticket) onSaved(d.ticket);
  };

  const sendReply = async () => {
    if (!confirm(`Email this reply to ${ticket.email}?`)) return;
    const d = await api<{ ticket: SupportTicket }>(`/api/support/admin/tickets/${ticket.id}/send-reply/`, {
      method: 'POST',
      body: JSON.stringify({ subject, body }),
    });
    setMsg(d.ok ? 'Reply sent.' : d.message || 'Not sent.');
    if (d.ticket) onSaved(d.ticket);
  };

  const madeTemplate = () => {
    const topic = String(ticket.request?.topic || ticket.subject);
    setSubject(`Your song is out: ${topic}`);
    setBody(`Hi${ticket.handle ? ` ${ticket.handle}` : ''},\n\nYou asked us for a song about "${topic}". It's out:\n${songUrl || '(paste the song link)'}\n\nThanks for the idea.\nMetaweb Punks`);
  };

  return (
    <div className="box">
      <h3 style={{ marginTop: 0 }}>{ticket.subject}</h3>
      <p className="muted">
        {when(ticket.createdAt)} · {ticket.handle || 'anonymous'} {ticket.email ? `· ${ticket.email}` : '· no email'} {ticket.userId ? '· signed in' : ''}
      </p>
      <pre className="brief">{ticket.body}</pre>

      <div className="row" style={{ marginTop: '1rem' }}>
        <label style={{ margin: 0 }}>
          Status
          <select value={ticket.status} onChange={(e) => patch({ status: e.target.value })}>
            <option value="open">Open</option>
            <option value="triaged">Triaged</option>
            <option value="closed">Closed</option>
          </select>
        </label>
        {isSong ? (
          <label style={{ margin: 0 }}>
            Outcome
            <select value={ticket.outcome || ''} onChange={(e) => patch({ outcome: e.target.value || null })}>
              <option value="">Undecided</option>
              <option value="accepted">Accepted</option>
              <option value="declined">Declined</option>
              <option value="made">Made</option>
            </select>
          </label>
        ) : null}
      </div>
      {isSong ? (
        <div className="row">
          <input type="url" placeholder="Song link (pad URL)" value={songUrl} onChange={(e) => setSongUrl(e.target.value)} style={{ flex: 1 }} />
          <button className="copy-btn" type="button" onClick={() => patch({ songUrl })}>Save link</button>
        </div>
      ) : null}

      <h4>Reply</h4>
      {ticket.draftReply.sentAt ? <p className="muted">Last reply sent {when(ticket.draftReply.sentAt)} by {ticket.draftReply.sentBy}.</p> : null}
      {ticket.email ? (
        <>
          {isSong ? <button className="copy-btn" type="button" onClick={madeTemplate}>Fill in “your song is out”</button> : null}
          <label>Subject<input value={subject} onChange={(e) => setSubject(e.target.value)} /></label>
          <label>Message<textarea value={body} onChange={(e) => setBody(e.target.value)} /></label>
          <div className="row">
            <button className="copy-btn" type="button" onClick={() => patch({ draftReply: { subject, body } }, 'Draft saved.')}>Save draft</button>
            <button className="btn btn-primary btn-small" type="button" disabled={!body.trim()} onClick={sendReply}>Send reply</button>
          </div>
        </>
      ) : (
        <p className="muted">No email address on this ticket, so there is no one to reply to.</p>
      )}

      <h4>Notes</h4>
      {ticket.agentNotes.map((n) => (
        <p key={n.id} style={{ fontSize: '.88rem' }}>
          <span className="pill">{n.kind}</span>
          <strong>{n.author}</strong> <span className="muted">{when(n.at)}</span>
          <br />
          {n.text}
        </p>
      ))}
      <div className="row">
        <input placeholder="Add a note" value={note} onChange={(e) => setNote(e.target.value)} style={{ flex: 1 }} />
        <button className="copy-btn" type="button" disabled={!note.trim()} onClick={() => patch({ note: { text: note } }, 'Note added.').then(() => setNote(''))}>Add</button>
      </div>
      <p className="msg">{msg}</p>
    </div>
  );
}
