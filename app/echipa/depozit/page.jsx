import Link from 'next/link';
import { requireTeam } from '@/lib/session';
import { getEquipment, GEAR_CATEGORIES, GEAR_CATEGORY_LABEL } from '@/lib/warehouse';
import PanelBar from '@/components/panel/PanelBar';
import EquipmentForm from '@/components/panel/EquipmentForm';

export const dynamic = 'force-dynamic';

export default async function Warehouse({ searchParams }) {
  const session = await requireTeam();
  const sp = (await searchParams) || {};
  const all = sp.toate === '1';
  const cat = GEAR_CATEGORY_LABEL[sp.cat] ? sp.cat : '';
  const items = (await getEquipment({ includeInactive: all })).filter((i) => !cat || i.category === cat);
  const groups = GEAR_CATEGORIES.map(([k, l]) => [k, l, items.filter((i) => i.category === k)]).filter(([, , list]) => list.length);
  const url = (c, t = all) => `/echipa/depozit?${new URLSearchParams({ ...(c ? { cat: c } : {}), ...(t ? { toate: '1' } : {}) })}`;

  return (
    <>
      <PanelBar session={session} zone="team" />
      <main className="adm-main">
        <h1 className="adm-title">Depozit</h1>
        <p className="adm-muted adm-lead">
          Tot echipamentul firmei. Ce pui aici apare la încărcarea pentru fiecare eveniment.
        </p>

        <EquipmentForm categories={GEAR_CATEGORIES} />

        <div className="adm-tabs adm-section" role="group" aria-label="Categorie">
          <Link href={url('')} className="chip" aria-pressed={!cat}>
            Toate
          </Link>
          {GEAR_CATEGORIES.map(([k, l]) => (
            <Link key={k} href={url(k)} className="chip" aria-pressed={cat === k}>
              {l}
            </Link>
          ))}
        </div>

        {groups.length === 0 ? (
          <p className="adm-muted adm-card">
            {cat ? 'Nimic în categoria asta.' : 'Depozitul e gol. Adaugă primul echipament cu butonul de mai sus.'}
          </p>
        ) : (
          groups.map(([k, label, list]) => (
            <section key={k} className="adm-section">
              <h2 className="adm-h2">{label}</h2>
              <ul className="adm-stock">
                {list.map((i) => (
                  <li key={i.id} className={i.active ? '' : 'is-off'}>
                    <Link href={`/echipa/depozit/${i.id}`} className="adm-stock__link">
                      <span className="adm-stock__name">
                        <strong>{i.name}</strong>
                        {i.location && <span className="adm-muted adm-small">{i.location}</span>}
                      </span>
                      <span className="adm-stock__qty">
                        <strong>{i.qty} buc.</strong>
                        {!i.active && <span className="adm-tag adm-tag--off">scos din folosință</span>}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ))
        )}

        <p className="adm-row">
          <Link href={url(cat, !all)} className="adm-link adm-small">
            {all ? 'Ascunde ce e scos din folosință' : 'Arată și ce e scos din folosință'}
          </Link>
        </p>
      </main>
    </>
  );
}
