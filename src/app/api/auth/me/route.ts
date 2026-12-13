import { NextResponse } from 'next/server';
import { isAdminEmail } from '@/lib/admin-auth';
import { readSession, sessionToAuthUser } from '@/lib/auth-session';

export async function GET() {
  const session = await readSession();
  if (!session) return NextResponse.json({ authenticated: false });
  return NextResponse.json({
    authenticated: true,
    user: sessionToAuthUser(session),
    email: session.email || null,
    isAdmin: await isAdminEmail(session.email),
  });
}
