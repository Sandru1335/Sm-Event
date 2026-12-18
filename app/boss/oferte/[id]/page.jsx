import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requireBoss } from '@/lib/session';
import { getOffer, getPackages } from '@/lib/sales';
import { getMembers } from '@/lib/store';
import { fmtDay, todayInRomania } from '@/lib/dates';
import { getSchedule } from '@/lib/availability';
import { busyOn } from '@/lib/crew';
import PanelBar from '@/components/panel/PanelBar';
import OfferEditor from '@/components/panel/OfferEditor';

export const dynamic = 'force-dynamic';

export default async function OfferPage({ params }) {
  const { id } = await params;
  const session = await requireBoss();
  if (!/^\d+$/.test(id)) notFound();
  const [offer, packages, members] = await Promise.all([getOffer(id), getPackages({ activeOnly: true }), getMembers()]);
  if (!offer) notFound();
  const djs = members.filter((m) => m.role === 'dj').map(({ slug, name }) => ({ slug, name }));
  const djBusy = offer.lead.date ? busyOn(await getSchedule(todayInRomania()), offer.lead.date) : {};
  const l = offer.lead;

  return (
    <>
      <PanelBar session={session} zone="boss" />
      <main className="adm-main">
        <Link href={`/boss/clienti/${l.id}?tab=oferta`} className="adm-back">
          ← {l.name}
        </Link>
        <h1 className="adm-title">Ofertă · {l.name}</h1>
        <p className="adm-muted adm-lead">
          {fmtDay(l.date)}
          {l.type && ` · ${l.type}`}
          {l.location && ` · ${l.location}`}
          {l.guests && ` · ${l.guests} invitați`} · {l.phone}
        </p>
        <OfferEditor offer={offer} packages={packages} djs={djs} djBusy={djBusy} />
      </main>
    </>
  );
}
