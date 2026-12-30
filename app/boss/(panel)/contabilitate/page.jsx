import Link from 'next/link';
import { requireBoss } from '@/lib/session';
import { accounting, yearEvents, unpaidFees } from '@/lib/finance';
import { receivables } from '@/lib/portal';
import { getMembers } from '@/lib/store';
import { EVENT_STATUS_LABEL } from '@/lib/status';
import { fmtEur } from '@/lib/money';
import { todayInRomania, fmtDayShort, plural } from '@/lib/dates';
import PageHead from '@/components/panel/PageHead';
import BarList from '@/components/panel/BarList';
import HistoryChart from '@/components/panel/HistoryChart';

export const dynamic = 'force-dynamic';

const minus = (v) => (v ? fmtEur(-v) : '');
const SHOWN = 6;

// Contabilitatea: cardurile anului ales, ce e de încasat și de plătit, graficele, apoi fiecare eveniment.
// Contractele au pagina lor; aici se văd doar sumele.
export default async function Accounting({ searchParams }) {
  await requireBoss();
  const sp = (await searchParams) || {};
  const today = todayInRomania();
  const current = Number(today.slice(0, 4));
  const year = /^\d{4}$/.test(sp.an || '') && Math.abs(Number(sp.an) - current) <= 10 ? Number(sp.an) : current;
  const [a, events, unpaid, due, members] = await Promise.all([accounting(year, today), yearEvents(year), unpaidFees(today), receivables(today), getMembers({ withRemoved: true })]);
  const names = Object.fromEntries(members.map((m) => [m.slug, m.name]));
  const cards = [
    ['Venit', a.revenue, [plural(a.contracts, 'contract semnat', 'contracte semnate'), a.manual > 0 && `${fmtEur(a.manual)} fără contract`, a.unsigned > 0 && `${fmtEur(a.unsigned)} încă nesemnate`].filter(Boolean).join(', ')],
    ['Cheltuieli', a.costs, 'onorarii, cheltuieli și amortizare'],
    ['Profit', a.profit, 'venit minus cheltuieli'],
  ];
  const owed = (x) => (
    <li key={`${x.eventId}-${x.key}`}>
      <Link href={`/boss/evenimente/${x.eventId}?tab=oferta`} className="adm-list__link">
        <strong>{x.title}</strong>
        <span className={`adm-small ${x.late ? 'adm-warn' : 'adm-muted'}`}>
          {x.the}, {x.due ? `${x.late ? 'termenul a fost' : 'până'} ${fmtDayShort(x.due)}` : 'fără termen'}
        </span>
      </Link>
      <span className="adm-nowrap">{fmtEur(x.amount)}</span>
    </li>
  );

  return (
    <main className="adm-main">
      <PageHead title={`Contabilitate ${year}`}>
        <Link href={`/boss/contabilitate?an=${year - 1}`} className="btn btn--small btn--ghost" aria-label={`Anul ${year - 1}`}>
          {year - 1}
        </Link>
        <Link href={`/boss/contabilitate?an=${year + 1}`} className="btn btn--small btn--ghost" aria-label={`Anul ${year + 1}`}>
          {year + 1}
        </Link>
        <Link href={`/boss/cheltuieli?an=${year}`} className="btn btn--small btn--ghost">
          Cheltuieli
        </Link>
      </PageHead>

      <div className="adm-stack">
        <dl className="adm-kpis">
          {cards.map(([label, value, note]) => (
            <div key={label} className="adm-card">
              <dt>{label}</dt>
              <dd className={`adm-kpis__v${value < 0 ? ' adm-error' : ''}`}>{fmtEur(value)}</dd>
              <dd className="adm-muted adm-small">{note}</dd>
            </div>
          ))}
        </dl>

        {(due.list.length > 0 || unpaid.length > 0) && (
          <div className="adm-split">
            {due.list.length > 0 && (
              <section className="adm-card">
                <div className="adm-offer__top">
                  <h2 className="adm-h2">De încasat</h2>
                  <strong>{fmtEur(due.total)}</strong>
                </div>
                <ul className="adm-list">{due.list.slice(0, SHOWN).map(owed)}</ul>
                {due.list.length > SHOWN && (
                  <details className="adm-more">
                    <summary>Încă {due.list.length - SHOWN}</summary>
                    <ul className="adm-list">{due.list.slice(SHOWN).map(owed)}</ul>
                  </details>
                )}
              </section>
            )}
            {unpaid.length > 0 && (
              <section className="adm-card">
                <div className="adm-offer__top">
                  <h2 className="adm-h2">Onorarii de plătit</h2>
                  <strong>{fmtEur(unpaid.reduce((s, p) => s + p.amount, 0))}</strong>
                </div>
                <ul className="adm-list">
                  {unpaid.map((p) => (
                    <li key={p.id}>
                      <Link href={`/boss/evenimente/${p.eventId}?tab=bani`} className="adm-list__link">
                        <strong>{names[p.member] || p.note || 'fără nume'}</strong>
                        <span className="adm-muted adm-small">
                          {p.eventTitle}, {fmtDayShort(p.eventDate)}
                        </span>
                      </Link>
                      <span className="adm-nowrap">{fmtEur(p.amount)}</span>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </div>
        )}

        {a.history.length > 0 && (
          <section className="adm-card">
            <h2 className="adm-h2">Venit și cheltuieli</h2>
            <HistoryChart data={a.history} year={current} />
          </section>
        )}

        <div className="adm-split">
          <section className="adm-card">
            <h2 className="adm-h2">Cheltuieli pe categorii, {year}</h2>
            {a.categories.length ? <BarList rows={a.categories} share label={`Cheltuieli pe categorii în ${year}`} /> : <p className="adm-muted">Nicio cheltuială în {year}.</p>}
          </section>
          <section className="adm-card">
            <h2 className="adm-h2">Venit pe DJ, de la 1 ianuarie până azi</h2>
            {a.djs.length ? <BarList rows={a.djs} label="Venit pe DJ de la începutul anului" /> : <p className="adm-muted">Niciun DJ în echipă.</p>}
            <p className="adm-muted adm-small adm-section">Din contractele semnate anul ăsta. Dacă la un eveniment merg doi DJ, suma se împarte.</p>
          </section>
        </div>

        <section className="adm-card">
          <h2 className="adm-h2">Pe evenimente</h2>
          {events.length === 0 ? (
            <p className="adm-muted">Niciun eveniment cu bani în {year}.</p>
          ) : (
                <table className="adm-fin">
              <thead>
                <tr>
                  <th>Eveniment</th>
                  <th>Venit</th>
                  <th className="adm-hide-sm">Onorarii</th>
                  <th className="adm-hide-sm">Cheltuieli</th>
                  <th className="adm-hide-sm">Amortizare</th>
                  <th>Profit</th>
                </tr>
              </thead>
              <tbody>
                {events.map((e) => (
                  <tr key={e.id} className={e.final ? undefined : 'is-future'}>
                    <td>
                      <Link href={`/boss/evenimente/${e.id}?tab=bani`}>{e.title}</Link>
                      <span className="adm-muted adm-small adm-block">
                        {fmtDayShort(e.date)}
                        {!e.final && `, ${EVENT_STATUS_LABEL[e.status].toLowerCase()}`}
                      </span>
                    </td>
                    <td>{fmtEur(e.revenue)}</td>
                    <td className="adm-hide-sm">{minus(e.pay)}</td>
                    <td className="adm-hide-sm">{minus(e.expenses)}</td>
                    <td className="adm-hide-sm">{minus(e.depreciation)}</td>
                    <td className={e.profit < 0 ? 'is-bad' : ''}>{fmtEur(e.profit)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          {events.length > 0 && <p className="adm-muted adm-small adm-section">După data evenimentului, nu a contractului. La cele care urmează, amortizarea e o estimare.</p>}
        </section>
      </div>
    </main>
  );
}
