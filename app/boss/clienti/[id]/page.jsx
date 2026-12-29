import { notFound, redirect } from 'next/navigation';
import { requireBoss } from '@/lib/session';
import { getDb } from '@/lib/db';

export const dynamic = 'force-dynamic';

// Adresa veche a fișei, după client. Trimite la eveniment (linkuri din emailuri vechi).
export default async function Page({ params, searchParams }) {
  const { id } = await params;
  await requireBoss();
  if (!/^\d+$/.test(id)) notFound();
  const ev = await (await getDb()).get('SELECT id FROM events WHERE lead_id = ? ORDER BY id DESC LIMIT 1', [Number(id)]);
  if (!ev) notFound();
  const { tab } = (await searchParams) || {};
  redirect(`/boss/evenimente/${ev.id}${/^[a-z]+$/.test(tab || '') ? `?tab=${tab}` : ''}`);
}
