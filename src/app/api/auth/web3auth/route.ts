import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { decodeJwt } from 'jose';
import { setSessionCookies } from '@/lib/auth-session';
import { getGovHubAuthBaseUrl } from '@/lib/web3auth-config';
import { identityFromWeb3AuthClaims } from '@/lib/web3auth-verify';

/**
 * Estate sign-in: Gov Hub verifies the Web3Auth idToken once and returns the estate account,
 * then this site sets its own encrypted session cookie (same flow as desirableproperties.org).
 */
export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    const idToken = String(body.idToken || body.id_token || '').trim();
    if (!idToken) return NextResponse.json({ error: 'idToken required' }, { status: 400 });

    const ghRes = await fetch(`${getGovHubAuthBaseUrl()}/api/auth/web3auth`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ idToken, evmAddress: body.evmAddress || '' }),
      signal: AbortSignal.timeout(30000),
    });
    const ghData = await ghRes.json().catch(() => ({}));
    if (!ghRes.ok) {
      return NextResponse.json({ error: ghData.error || 'Gov Hub sign-in failed' }, { status: ghRes.status });
    }
    if (ghData.mfaRequired) {
      return NextResponse.json(
        { error: 'MFA is enabled on this account. Sign in at Gov Hub first, then return here.', mfaRequired: true },
        { status: 403 },
      );
    }

    const identity = identityFromWeb3AuthClaims(decodeJwt(idToken) as Record<string, unknown>);
    const user = ghData.user || {};
    const session = {
      verifierId: identity.verifierId,
      userId: String(user.id || ''),
      username: String(user.username || ''),
      displayName: user.displayName || user.oauthName || identity.name || null,
      profileImage: user.profileImage || identity.profileImage || null,
      email: identity.email,
    };
    if (!session.userId) return NextResponse.json({ error: 'Gov Hub returned no account' }, { status: 502 });

    const response = NextResponse.json({
      ok: true,
      user: {
        id: session.userId,
        username: session.username,
        displayName: session.displayName,
        profileImage: session.profileImage,
        verifierId: session.verifierId,
      },
    });
    await setSessionCookies(response.cookies, session, await cookies());
    return response;
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Authentication failed';
    return NextResponse.json({ error: message }, { status: message.includes('AUTH_SESSION_SECRET') ? 500 : 401 });
  }
}
