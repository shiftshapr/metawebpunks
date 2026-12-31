import { NextResponse } from 'next/server';
import { allAdminEmails, requireAdmin } from '@/lib/admin-auth';
import { isDatabaseConfigured } from '@/lib/db';
import { mwpEnv, publicBase } from '@/lib/env';
import { mailConfigured } from '@/lib/mail';
import { alertRecipients } from '@/lib/support-notify';

export async function GET() {
  const auth = await requireAdmin();
  if (!auth.ok) return auth.response;
  return NextResponse.json({
    ok: true,
    isAdmin: true,
    email: auth.email,
    adminEmails: await allAdminEmails(),
    env: mwpEnv(),
    publicBase: publicBase(),
    databaseConfigured: isDatabaseConfigured(),
    mailConfigured: mailConfigured(),
    alertRecipients: alertRecipients(),
  });
}
