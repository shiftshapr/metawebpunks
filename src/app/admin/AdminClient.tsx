'use client';

import { useCallback, useEffect, useState } from 'react';
import { SignInButton, SignedInAs } from '@/components/SignInGate';
import { useAdminAuthGate } from '@/lib/use-admin-auth-gate';
import { BroadcastPanel } from './BroadcastPanel';
import { SupportPanel } from './SupportPanel';

const TABS = [
  { id: 'support', label: 'Support & song requests' },
  { id: 'broadcast', label: 'Broadcast' },
  { id: 'admins', label: 'Admins' },
  { id: 'site', label: 'Site' },
] as const;
type TabId = (typeof TABS)[number]['id'];

export async function api<T = Record<string, unknown>>(url: string, init?: RequestInit): Promise<T & { ok?: boolean; message?: string; error?: string }> {
  const res = await fetch(url, {
    credentials: 'include',
    ...init,
    headers: { 'Content-Type': 'application/json', ...(init?.headers || {}) },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok && data.ok === undefined) data.ok = false;
  return data;
}

export function AdminClient() {
  const { authState, error, retry } = useAdminAuthGate();
  const [tab, setTab] = useState<TabId>('support');

  useEffect(() => {
    const t = new URLSearchParams(window.location.search).get('tab');
    if (t && TABS.some((x) => x.id === t)) setTab(t as TabId);
  }, []);

  const pick = (id: TabId) => {
    setTab(id);
    const url = new URL(window.location.href);
    url.searchParams.set('tab', id);
    window.history.replaceState(null, '', url.toString());
  };

  if (authState === 'loading') return <p className="muted">Checking access…</p>;
  if (authState === 'needs-sign-in' || authState === 'signing-in') {
    return (
      <section>
        <h1>Admin</h1>
        <p className="muted">Sign in with an admin account.</p>
        <button className="btn btn-primary" type="button" disabled={authState === 'signing-in'} onClick={retry}>
          {authState === 'signing-in' ? 'Signing in…' : 'Sign in'}
        </button>
        {error ? <p className="msg err">{error}</p> : null}
      </section>
    );
  }
  if (authState === 'forbidden') {
    return (
      <section>
        <h1>Admin</h1>
        <SignedInAs />
        <p>This account is not a Metaweb Punks admin. Ask an admin to add your email.</p>
      </section>
    );
  }

  return (
    <section>
      <h1>Admin</h1>
      <SignedInAs />
      <div className="tabs" role="tablist">
        {TABS.map((t) => (
          <button key={t.id} type="button" role="tab" aria-selected={tab === t.id} onClick={() => pick(t.id)}>
            {t.label}
          </button>
        ))}
      </div>
      {tab === 'support' && <SupportPanel />}
      {tab === 'broadcast' && <BroadcastPanel />}
      {tab === 'admins' && <AdminsPanel />}
      {tab === 'site' && <SitePanel />}
    </section>
  );
}

function AdminsPanel() {
  const [admins, setAdmins] = useState<{ email: string; source: 'env' | 'db' }[]>([]);
  const [email, setEmail] = useState('');
  const [msg, setMsg] = useState('');
  const load = useCallback(async () => {
    const d = await api<{ admins: { email: string; source: 'env' | 'db' }[] }>('/api/admin/admins/');
    if (d.admins) setAdmins(d.admins);
  }, []);
  useEffect(() => {
    void load();
  }, [load]);
  const add = async () => {
    const d = await api<{ admins: typeof admins }>('/api/admin/admins/', { method: 'POST', body: JSON.stringify({ email }) });
    setMsg(d.ok ? 'Added.' : d.message || 'Could not add.');
    if (d.admins) setAdmins(d.admins);
    if (d.ok) setEmail('');
  };
  const remove = async (e: string) => {
    const d = await api<{ admins: typeof admins }>(`/api/admin/admins/?email=${encodeURIComponent(e)}`, { method: 'DELETE' });
    setMsg(d.ok ? 'Removed.' : d.message || 'Could not remove.');
    if (d.admins) setAdmins(d.admins);
  };
  return (
    <div className="panel">
      <div className="box">
        <p className="muted">Admins sign in with Google or email (Web3Auth). Emails set on the server (MWP_ADMIN_EMAILS) can only be changed there.</p>
        <table className="simple">
          <tbody>
            {admins.map((a) => (
              <tr key={a.email}>
                <td>{a.email}</td>
                <td className="muted">{a.source === 'env' ? 'server setting' : 'added here'}</td>
                <td>{a.source === 'db' ? <button className="copy-btn" type="button" onClick={() => remove(a.email)}>Remove</button> : null}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="row" style={{ marginTop: '1rem' }}>
          <input type="email" placeholder="name@example.com" value={email} onChange={(e) => setEmail(e.target.value)} />
          <button className="btn btn-primary btn-small" type="button" onClick={add} disabled={!email}>
            Add admin
          </button>
        </div>
        <p className="msg">{msg}</p>
      </div>
    </div>
  );
}

type SiteInfo = {
  env: string;
  publicBase: string;
  databaseConfigured: boolean;
  mailConfigured: boolean;
  alertRecipients: string[];
};
type Flag = { name: string; about: string; on: boolean; onForYou: boolean; envOverride: string | null };

function SitePanel() {
  const [info, setInfo] = useState<SiteInfo | null>(null);
  const [flags, setFlags] = useState<Flag[]>([]);
  useEffect(() => {
    void api<SiteInfo>('/api/admin/me/').then((d) => d.ok && setInfo(d));
    void api<{ flags: Flag[] }>('/api/admin/flags/').then((d) => d.flags && setFlags(d.flags));
  }, []);
  if (!info) return <p className="muted">Loading…</p>;
  return (
    <div className="panel">
      <div className="box">
        <table className="simple">
          <tbody>
            <tr><th>Environment</th><td>{info.env}</td></tr>
            <tr><th>Address</th><td>{info.publicBase}</td></tr>
            <tr><th>Database</th><td>{info.databaseConfigured ? 'connected' : 'not configured (MWP_DATABASE_URL)'}</td></tr>
            <tr><th>Email (Resend)</th><td>{info.mailConfigured ? 'configured' : 'not configured (RESEND_API_KEY): nothing is emailed'}</td></tr>
            <tr><th>Ticket alerts go to</th><td>{info.alertRecipients.join(', ')}</td></tr>
          </tbody>
        </table>
      </div>
      <div className="box">
        <h3>Beta features</h3>
        <p className="muted">On in staging, off in production until released. Set MWP_FLAG_&lt;NAME&gt;=on on a box to release one. On staging, add ?preview=name (or ?preview=all, ?preview=off) to any page to try a feature in your browser.</p>
        <table className="simple">
          <thead><tr><th>Feature</th><th>Here</th><th>For you</th><th>Server override</th></tr></thead>
          <tbody>
            {flags.map((f) => (
              <tr key={f.name}>
                <td><code>{f.name}</code><br /><span className="muted">{f.about}</span></td>
                <td>{f.on ? 'on' : 'off'}</td>
                <td>{f.onForYou ? 'on' : 'off'}</td>
                <td>{f.envOverride || '–'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export { SignInButton };
