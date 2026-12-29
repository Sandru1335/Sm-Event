import Link from 'next/link';
import { requirePanel } from '@/lib/session';
import { baseOf } from '@/lib/base';
import { getEquipment, GEAR_CATEGORIES, GEAR_CATEGORY_LABEL } from '@/lib/warehouse';
import { WarehouseHead } from '@/components/panel/EquipmentForm';

// Tot echipamentul firmei. Ce e aici apare la încărcarea pentru fiecare eveniment.
export default async function WarehouseView({ zone, searchParams }) {
  await requirePanel(zone);
  const base = `${baseOf(zone)}/depozit`;
  const sp = (await searchParams) || {};
  const all = sp.toate === '1';
  const cat = GEAR_CATEGORY_LABEL[sp.cat] ? sp.cat : '';
  const stock = await getEquipment({ includeInactive: true });
  const items = stock.filter((i) => (all || i.active) && (!cat || i.category === cat));
  const off = stock.filter((i) => !i.active).length;
  // Coloanele în care n-a scris nimeni nimic nu apar.
  const has = Object.fromEntries(['location', 'serial', 'notes'].map((k) => [k, items.some((i) => i[k])]));
  const groups = GEAR_CATEGORIES.map(([k, l]) => [k, l, items.filter((i) => i.category === k)]).filter(([, , list]) => list.length);
  const url = (c, t = all) => {
    const s = new URLSearchParams({ ...(c && { cat: c }), ...(t && { toate: '1' }) }).toString();
    return s ? `${base}?${s}` : base;
  };

  return (
    <main className="adm-main">
      <WarehouseHead categories={GEAR_CATEGORIES} />

      <div className="adm-filters">
        <div className="adm-tabs" role="group" aria-label="Categorie">
          <Link href={url('')} className="chip" aria-current={cat ? undefined : 'true'}>
            Toate
          </Link>
          {GEAR_CATEGORIES.filter(([k]) => k === cat || stock.some((i) => i.category === k && (all || i.active))).map(([k, l]) => (
            <Link key={k} href={url(k)} className="chip" aria-current={cat === k ? 'true' : undefined}>
              {l}
              <span className="chip__n">{stock.filter((i) => i.category === k && (all || i.active)).length}</span>
            </Link>
          ))}
        </div>
        {off > 0 && (
          <Link href={url(cat, !all)} className="adm-link adm-small">
            {all ? 'Ascunde ce e scos din folosință' : `Arată și ce e scos din folosință (${off})`}
          </Link>
        )}
      </div>

      {groups.length === 0 ? (
        <p className="adm-muted adm-card">{cat ? 'Nimic în categoria asta.' : 'Depozitul e gol. Apasă „+ Echipament”. Ce adaugi aici îl alegi apoi la încărcarea pentru fiecare eveniment.'}</p>
      ) : (
        <div className="adm-tablewrap adm-card adm-card--flush">
          <table className="adm-evtable">
            <thead>
              <tr>
                <th>Echipament</th>
                <th className="adm-num">Bucăți</th>
                {has.location && <th className="adm-hide-sm">Unde stă</th>}
                {has.serial && <th className="adm-hide-md">Serie</th>}
                {has.notes && <th className="adm-hide-md">Observații</th>}
              </tr>
            </thead>
            {groups.map(([k, label, list]) => (
              <tbody key={k}>
                {!cat && (
                  <tr className="adm-evtable__group">
                    <th colSpan={2 + Object.values(has).filter(Boolean).length} scope="rowgroup">
                      {label}
                    </th>
                  </tr>
                )}
                {list.map((i) => (
                  <tr key={i.id} className={i.active ? undefined : 'is-past'}>
                    <td className="adm-evtable__title">
                      <Link href={`${base}/${i.id}`}>{i.name}</Link> {!i.active && <span className="adm-tag adm-tag--off">scos din folosință</span>}
                    </td>
                    <td className="adm-num">{i.qty}</td>
                    {has.location && <td className="adm-hide-sm">{i.location}</td>}
                    {has.serial && <td className="adm-hide-md">{i.serial}</td>}
                    {has.notes && <td className="adm-hide-md adm-clip">{i.notes}</td>}
                  </tr>
                ))}
              </tbody>
            ))}
          </table>
        </div>
      )}
    </main>
  );
}
