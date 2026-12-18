// Linkurile vechi de ofertă, trimise deja clienților, duc acum pe pagina clientului.
import { notFound, redirect } from 'next/navigation';
import { portalTokenForOffer } from '@/lib/portal';

export const dynamic = 'force-dynamic';
export const metadata = { robots: { index: false, follow: false } };

export default async function OldOfferLink({ params }) {
  const { token } = await params;
  const portal = await portalTokenForOffer(token);
  if (!portal) notFound();
  redirect(`/client/${portal}?tab=oferta`);
}
