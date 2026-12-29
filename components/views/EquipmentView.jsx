import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requirePanel } from '@/lib/session';
import { baseOf } from '@/lib/base';
import { getEquipmentItem, upcomingUse, GEAR_CATEGORIES, GEAR_CATEGORY_LABEL } from '@/lib/warehouse';
import { todayInRomania, fmtDayShort } from '@/lib/dates';
import PanelBar from '@/components/panel/PanelBar';
import PageHead from '@/components/panel/PageHead';
import EquipmentForm from '@/components/panel/EquipmentForm';

export default async function EquipmentView({ zone, params }) {
  const { id } = await params;
  const session = await requirePanel(zone);
  const base = baseOf(zone);
  if (!/^\d+$/.test(id)) notFound();
  const item = await getEquipmentItem(id);
  if (!item) notFound();
  const uses = await upcomingUse(item.id, todayInRomania());

  return (
    <>
      <PanelBar session={session} zone={zone} />
      <main className="adm-main">
        <PageHead
          back={{ href: `${base}/depozit`, label: 'Depozit' }}
          title={item.name}
          meta={[GEAR_CATEGORY_LABEL[item.category], `${item.qty} buc.`, !item.active && 'scos din folosință'].filter(Boolean).join(' · ')}
        />
        <div className="adm-split adm-split--main">
          <section className="adm-card">
            <h2 className="adm-h2">Date</h2>
            <EquipmentForm item={item} categories={GEAR_CATEGORIES} />
          </section>
          <section className="adm-card">
            <h2 className="adm-h2">Pleacă la</h2>
            {uses.length === 0 ? (
              <p className="adm-muted">Nu e trecut la niciun eveniment de acum încolo.</p>
            ) : (
              <ul className="adm-todo">
                {uses.map((u) => (
                  <li key={u.id}>
                    <Link href={`${base}/evenimente/${u.id}?tab=pregatire`}>
                      <strong>{u.title}</strong>
                      <span className="adm-muted adm-small">
                        {fmtDayShort(u.date)} · {u.qty} buc.
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </main>
    </>
  );
}
