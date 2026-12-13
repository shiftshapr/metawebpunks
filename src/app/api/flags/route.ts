import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { PREVIEW_COOKIE, allFlags } from '@/lib/flags';

/** Which beta features are on for this visitor; the static pages read it to decide what to show. */
export async function GET() {
  const preview = (await cookies()).get(PREVIEW_COOKIE)?.value;
  return NextResponse.json({ flags: allFlags(preview) }, { headers: { 'Cache-Control': 'no-store' } });
}
