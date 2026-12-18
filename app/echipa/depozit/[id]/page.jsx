import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requireTeam } from '@/lib/session';
import { getEquipmentItem, upcomingUse, GEAR_CATEGORIES, GEAR_CATEGORY_LABEL } from '@/lib/warehouse';
import { todayInRomania, fmtDayShort } from '@/lib/dates';
import PanelBar from '@/components/panel/PanelBar';
import EquipmentForm from '@/components/panel/EquipmentForm';

export const dynamic = 'force-dynamic';

export default async function EquipmentPage({ params }) {
  const { id } = await params;
  const session = await requireTeam();
  if (!/^\d+$/.test(id)) notFound();
  const item = await getEquipmentItem(id);
  if (!item) notFound();
  const uses = await upcomingUse(item.id, todayInRomania());

  return (
    <>
      <PanelBar session={session} zone="team" />
      <main className="adm-main">
        <Link href={`/echipa/depozit?cat=${item.category}`} className="adm-back">
          ← Depozit
        </Link>
        <h1 className="adm-title">{item.name}</h1>
        <p className="adm-muted adm-lead">
          {GEAR_CATEGORY_LABEL[item.category]} · {item.qty} buc.
          {item.location && ` · ${item.location}`}
          {!item.active && ' · scos din folosință'}
        </p>

        <EquipmentForm item={item} categories={GEAR_CATEGORIES} startOpen />

        <section className="adm-section">
          <h2 className="adm-h2">Pleacă la</h2>
          {uses.length === 0 ? (
            <p className="adm-muted">Nu e trecut la niciun eveniment de acum încolo.</p>
          ) : (
            <ul className="adm-list">
              {uses.map((u) => (
                <li key={u.id}>
                  <Link href={`/echipa/evenimente/${u.id}`}>
                    <strong>{fmtDayShort(u.date)}</strong>
                  </Link>
                  <span className="adm-muted">
                    {u.title} · {u.qty} buc.
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </main>
    </>
  );
}
