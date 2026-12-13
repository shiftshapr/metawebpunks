import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { hasSessionCookie } from '@/lib/auth-session-cookie';
import { PREVIEW_COOKIE, isBetaFlag, previewAllowed } from '@/lib/flags';

/** APIs that need a session (checked fully in each route). Admin pages are gated in the browser. */
const PROTECTED_API_PREFIXES = ['/api/admin/', '/api/support/admin/'];

export function proxy(request: NextRequest) {
  const host = (request.headers.get('host') || '').split(':')[0];
  const { pathname, searchParams } = request.nextUrl;

  if (host === 'www.metawebpunks.xyz') {
    const proto = request.headers.get('x-forwarded-proto') || 'https';
    return NextResponse.redirect(`${proto}://metawebpunks.xyz${pathname}${request.nextUrl.search}`, 301);
  }

  if (PROTECTED_API_PREFIXES.some((p) => pathname.startsWith(p))) {
    const bearer = (request.headers.get('authorization') || '').startsWith('Bearer ');
    if (!bearer && !hasSessionCookie(request.cookies)) {
      return NextResponse.json({ ok: false, error: 'unauthorized' }, { status: 401 });
    }
    return NextResponse.next();
  }

  // Staging only: ?preview=song_requests,song_signup (or all / off) turns beta features on for this browser.
  const preview = searchParams.get('preview');
  if (preview !== null && previewAllowed() && !pathname.startsWith('/api/')) {
    const names = preview.split(',').map((s) => s.trim().toLowerCase());
    const keep = names.filter((n) => n === 'all' || isBetaFlag(n));
    const response = NextResponse.next();
    if (names.includes('off') || !keep.length) response.cookies.delete(PREVIEW_COOKIE);
    else response.cookies.set(PREVIEW_COOKIE, keep.join(','), { path: '/', sameSite: 'lax', maxAge: 60 * 60 * 24 * 7 });
    return response;
  }
  return NextResponse.next();
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|assets/|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|css|js|mp3)$).*)'],
};
