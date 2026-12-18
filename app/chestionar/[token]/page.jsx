// Linkurile vechi de chestionar, trimise deja clienților, duc acum pe pagina clientului, la Planificare.
import { notFound, redirect } from 'next/navigation';
import { portalTokenForEvent } from '@/lib/portal';

export const dynamic = 'force-dynamic';
export const metadata = { robots: { index: false, follow: false } };

export default async function OldQuestionnaireLink({ params }) {
  const { token } = await params;
  const portal = await portalTokenForEvent(token);
  if (!portal) notFound();
  redirect(`/client/${portal}?tab=planificare`);
}
