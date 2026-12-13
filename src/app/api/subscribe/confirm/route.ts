import { confirmSubscriber } from '@/lib/broadcast';
import { plainPage } from '@/lib/plain-page';

export async function GET(request: Request) {
  const token = String(new URL(request.url).searchParams.get('token') || '').trim();
  if (token && (await confirmSubscriber(token))) {
    return plainPage("You're in", "We'll email you when a new Metaweb Punks song is out. Every email has a one-click unsubscribe.");
  }
  return plainPage('Link not recognised', 'This confirmation link is invalid or has expired. Sign up again from the songs page.', 404);
}
