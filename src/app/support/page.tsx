import { cookies } from 'next/headers';
import { notFound } from 'next/navigation';
import { PREVIEW_COOKIE, flagEnabled } from '@/lib/flags';
import { SupportClient } from './SupportClient';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Support | Metaweb Punks' };

export default async function SupportPage() {
  if (!flagEnabled('support_page', (await cookies()).get(PREVIEW_COOKIE)?.value)) notFound();
  return <SupportClient />;
}
