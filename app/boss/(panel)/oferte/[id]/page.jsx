import { notFound, redirect } from 'next/navigation';
import { requireBoss } from '@/lib/session';
import { getDb } from '@/lib/db';

export const dynamic = 'force-dynamic';

// Oferta se face acum chiar în fișa evenimentului. Pagina rămâne doar pentru linkurile vechi.
export default async function Page({ params }) {
  const { id } = await params;
  await requireBoss();
  if (!/^\d+$/.test(id)) notFound();
  const ev = await (await getDb()).get('SELECT e.id FROM events e JOIN offers o ON o.lead_id = e.lead_id WHERE o.id = ? ORDER BY e.id DESC LIMIT 1', [Number(id)]);
  if (!ev) notFound();
  redirect(`/boss/evenimente/${ev.id}?tab=oferta`);
}
