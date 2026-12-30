import Link from 'next/link';
import { requireBoss } from '@/lib/session';
import { getContracts, getSeries, nextContractNumber, contractCode } from '@/lib/sales';
import { todayInRomania } from '@/lib/dates';
import PageHead from '@/components/panel/PageHead';
import Tabs from '@/components/Tabs';
import ContractsTable from '@/components/panel/ContractsTable';

export const dynamic = 'force-dynamic';

const STATES = [
  ['', 'Toate'],
  ['programate', 'Eveniment programat'],
  ['incheiate', 'Eveniment încheiat'],
];

// Registrul contractelor pe un an, doar pentru boss: cu factură sau fără, iar la evenimentele încheiate bifezi când e achitat tot.
// Contractul se face din ofertă, pe fișa evenimentului; numărul îl primește singur.
export default async function Contracts({ searchParams }) {
  await requireBoss();
  const sp = (await searchParams) || {};
  const today = todayInRomania();
  const current = Number(today.slice(0, 4));
  const year = /^\d{4}$/.test(sp.an || '') && Math.abs(Number(sp.an) - current) <= 10 ? Number(sp.an) : current;
  const invoiced = sp.factura === 'da';
  const state = STATES.some(([k]) => k === sp.eveniment) ? sp.eveniment : '';
  const [all, series] = await Promise.all([getContracts({ year }), getSeries()]);
  const next = contractCode(series, current, await nextContractNumber(series, current));

  const held = (c) => Boolean(c.eventDate && c.eventDate < today);
  const tab = all.filter((c) => Boolean(c.invoicedAt) === invoiced);
  const inState = { '': tab, programate: tab.filter((c) => !held(c)), incheiate: tab.filter(held) };
  const href = (over) => {
    const p = new URLSearchParams();
    for (const [k, v] of Object.entries({ an: year === current ? '' : year, factura: invoiced ? 'da' : '', eveniment: state, ...over })) if (v) p.set(k, v);
    return `/boss/contracte${p.size ? `?${p}` : ''}`;
  };
  const without = all.filter((c) => !c.invoicedAt).length;

  return (
    <main className="adm-main">
      <PageHead title={`Contracte ${year}`} meta={`Următorul contract primește numărul ${next}`}>
        <Link href={href({ an: year - 1 })} className="btn btn--small btn--ghost" aria-label={`Anul ${year - 1}`}>
          {year - 1}
        </Link>
        <Link href={href({ an: year + 1 === current ? '' : year + 1 })} className="btn btn--small btn--ghost" aria-label={`Anul ${year + 1}`}>
          {year + 1}
        </Link>
      </PageHead>

      <div className="adm-evbar">
        <Tabs
          label="Factura"
          current={href({})}
          items={[
            [href({ factura: '' }), `Neînregistrate (${without})`],
            [href({ factura: 'da' }), `Înregistrate (${all.length - without})`],
          ]}
        />
      </div>
      <div className="adm-filters">
        <div className="adm-tabs" role="group" aria-label="Starea evenimentului">
          {STATES.map(([k, l]) => (
            <Link key={k || 'toate'} href={href({ eveniment: k })} className="chip" aria-current={state === k ? 'true' : undefined}>
              {l}
              <span className="chip__n">{inState[k].length}</span>
            </Link>
          ))}
        </div>
        <p className="adm-muted adm-small">{invoiced ? 'Contracte cu factură emisă.' : 'Contracte fără factură emisă.'}</p>
      </div>

      {inState[state].length === 0 ? (
        <p className="adm-card adm-muted">
          {all.length === 0 ? (
            <>
              Niciun contract în {year}. Îl generezi din oferta unui <Link href="/boss/evenimente?vedere=lista">eveniment</Link>.
            </>
          ) : (
            'Niciun contract aici.'
          )}
        </p>
      ) : (
        <div className="adm-tablewrap adm-card adm-card--flush">
          <ContractsTable contracts={inState[state].map(({ terms, signedTerms, notes, djFee, ...c }) => ({ ...c, held: held(c) }))} />
        </div>
      )}
    </main>
  );
}
