import { notFound, redirect } from 'next/navigation';
import { requireBoss } from '@/lib/session';
import { leadIdForEvent } from '@/lib/clients';

export const dynamic = 'force-dynamic';

// Un eveniment se vede pe fișa clientului lui. Adresa asta trimite acolo (linkuri din emailuri și din Bani).
export default async function EventRedirect({ params }) {
  const { id } = await params;
  await requireBoss();
  if (!/^\d+$/.test(id)) notFound();
  const leadId = await leadIdForEvent(id);
  if (!leadId) notFound();
  redirect(`/boss/clienti/${leadId}?tab=eveniment`);
}
