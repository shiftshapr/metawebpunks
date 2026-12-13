'use client';

import { useAuth } from '@/lib/auth-context';

/** Shows a sign-in button (Google or email through Web3Auth) when nobody is signed in. */
export function SignInButton({ label = 'Sign in' }: { label?: string }) {
  const { login, loginBusy, loginError } = useAuth();
  return (
    <div>
      <button className="btn btn-primary" type="button" disabled={loginBusy} onClick={() => login().catch(() => null)}>
        {loginBusy ? 'Signing in…' : label}
      </button>
      {loginError ? <p className="msg err">{loginError}</p> : null}
    </div>
  );
}

export function SignedInAs() {
  const { user, logout } = useAuth();
  if (!user) return null;
  return (
    <p className="muted row">
      <span>Signed in as {user.displayName || user.username}</span>
      <button className="copy-btn" type="button" onClick={() => logout()}>
        Sign out
      </button>
    </p>
  );
}
