import { NextResponse } from 'next/server';
import { unsubscribeByToken } from '@/lib/broadcast';
import { plainPage } from '@/lib/plain-page';

function tokenFrom(request: Request) {
  return String(new URL(request.url).searchParams.get('token') || '').trim();
}

export async function GET(request: Request) {
  if (await unsubscribeByToken(tokenFrom(request))) {
    return plainPage('Unsubscribed', "You won't get new-song emails from Metaweb Punks any more.");
  }
  return plainPage('Could not unsubscribe', 'This unsubscribe link is invalid. Reply to any of our emails and we will take you off by hand.', 404);
}

/** RFC 8058 one-click unsubscribe from the mail client. */
export async function POST(request: Request) {
  const ok = await unsubscribeByToken(tokenFrom(request));
  return new NextResponse(null, { status: ok ? 200 : 404 });
}
