import Link from 'next/link';
import { requireBoss } from '@/lib/session';
import { yearReport, unpaidFees, EXPENSE_LABEL } from '@/lib/finance';
import { receivables } from '@/lib/portal';
import { getMembers, leadStats } from '@/lib/store';
import { getContracts } from '@/lib/sales';
import { fmtEur } from '@/lib/money';
import { todayInRomania, fmtMonth, fmtDayShort, lastMonths, plural } from '@/lib/dates';
import PageHead from '@/components/panel/PageHead';
import MoneyBar from '@/components/panel/MoneyBar';
import ContractsTable from '@/components/panel/ContractsTable';

export const dynamic = 'force-dynamic';

const minus = (v) => (v ? fmtEur(-v) : '');
const SHOWN = 6;

// Banii firmei pe un an. Sus, socoteala; apoi ce ai de făcut (de încasat, de plătit) și de unde vin cifrele.
export default async function Money({ searchParams }) {
  await requireBoss();
  const sp = (await searchParams) || {};
  const today = todayInRomania();
  const current = Number(today.slice(0, 4));
  const year = /^\d{4}$/.test(sp.an || '') && Math.abs(Number(sp.an) - current) <= 10 ? Number(sp.an) : current;
  const [r, unpaid, due, members, contracts, leads] = await Promise.all([
    yearReport(year),
    unpaidFees(today),
    receivables(today),
    getMembers({ withRemoved: true }),
    getContracts({ year }),
    leadStats(today),
  ]);
  const names = Object.fromEntries(members.map((m) => [m.slug, m.name]));
  const t = r.totals;
  const active = r.months.filter((m) => m.events || m.expenses || m.revenue);
  const last12 = lastMonths(today, 12);
  const perMonth = leads.byMonth;
  const maxMonth = Math.max(1, ...last12.map((m) => perMonth[m] || 0));
  const cats = Object.entries(r.generalByCategory).sort((a, b) => b[1] - a[1]);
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
      <PageHead title={`Bani ${year}`}>
        <Link href={`/boss/bani?an=${year - 1}`} className="btn btn--small btn--ghost" aria-label={`Anul ${year - 1}`}>
          {year - 1}
        </Link>
        <Link href={`/boss/bani?an=${year + 1}`} className="btn btn--small btn--ghost" aria-label={`Anul ${year + 1}`}>
          {year + 1}
        </Link>
        <Link href={`/boss/cheltuieli?an=${year}`} className="btn btn--small btn--ghost">
          Cheltuieli
        </Link>
      </PageHead>

      <div className="adm-stack">
        <MoneyBar
          totals={t}
          note={`${plural(t.events, 'eveniment', 'evenimente')}. Venitul vine din contracte.${t.estimated ? ` Din amortizare, ${fmtEur(t.estimated)} sunt o estimare, până se termină evenimentele.` : ''} Facturile și TVA-ul rămân la contabil.`}
        />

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

        {active.length === 0 ? (
          <p className="adm-card adm-muted">Niciun ban trecut pe {year}. Venitul apare când confirmi un eveniment cu ofertă.</p>
        ) : (
          <>
            <section className="adm-card">
              <h2 className="adm-h2">Pe evenimente</h2>
              {r.events.length === 0 ? (
                <p className="adm-muted">Niciun eveniment în {year}.</p>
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
                    {r.events.map((e) => (
                      <tr key={e.id} className={e.final ? undefined : 'is-future'}>
                        <td>
                          <Link href={`/boss/evenimente/${e.id}?tab=bani`}>{e.title}</Link>
                          <span className="adm-muted adm-small adm-block">
                            {fmtDayShort(e.date)}
                            {!e.final && `, ${e.status}`}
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
            </section>

            <div className="adm-split adm-split--main">
              <section className="adm-card">
                <h2 className="adm-h2">Pe luni</h2>
                <table className="adm-fin">
                  <thead>
                    <tr>
                      <th>Luna</th>
                      <th className="adm-hide-sm">Evenimente</th>
                      <th>Venit</th>
                      <th className="adm-hide-sm">Onorarii</th>
                      <th className="adm-hide-sm">Cheltuieli</th>
                      <th className="adm-hide-sm">Amortizare</th>
                      <th>Profit</th>
                    </tr>
                  </thead>
                  <tbody>
                    {active.map((m) => (
                      <tr key={m.month} className={m.month > today.slice(0, 7) ? 'is-future' : ''}>
                        <td>{fmtMonth(m.month)}</td>
                        <td className="adm-hide-sm">{m.events || ''}</td>
                        <td>{m.revenue ? fmtEur(m.revenue) : ''}</td>
                        <td className="adm-hide-sm">{minus(m.pay)}</td>
                        <td className="adm-hide-sm">{minus(m.expenses)}</td>
                        <td className="adm-hide-sm">{minus(m.depreciation)}</td>
                        <td className={m.profit < 0 ? 'is-bad' : ''}>{fmtEur(m.profit)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </section>
              {cats.length > 0 && (
                <section className="adm-card">
                  <h2 className="adm-h2">Cheltuieli generale</h2>
                  <ul className="adm-list">
                    {cats.map(([k, v]) => (
                      <li key={k}>
                        <span>{EXPENSE_LABEL[k]}</span>
                        <span className="adm-nowrap">{fmtEur(v)}</span>
                      </li>
                    ))}
                  </ul>
                </section>
              )}
            </div>
          </>
        )}

        {contracts.length > 0 && (
          <details className="adm-card adm-more">
            <summary>
              Registrul contractelor {year} ({contracts.length})
            </summary>
            <ContractsTable contracts={contracts} names={names} />
          </details>
        )}

        <section className="adm-card">
          <h2 className="adm-h2">Cereri de pe site, în ultimele 12 luni</h2>
          <p className="adm-muted adm-small">
            Luna asta: {perMonth[today.slice(0, 7)] || 0}. {leads.conversion === null ? 'Încă nu s-a închis nicio cerere.' : `Din cererile închise, ${leads.conversion}% s-au confirmat.`}
          </p>
          <div className="adm-bars" role="img" aria-label={`Cereri pe lună: ${last12.map((m) => `${fmtMonth(m)} ${perMonth[m] || 0}`).join(', ')}`}>
            {last12.map((m) => (
              <div className="adm-bars__col" key={m}>
                <span className="adm-bars__n">{perMonth[m] || ''}</span>
                <span className="adm-bars__bar" style={{ height: `${((perMonth[m] || 0) / maxMonth) * 100}%` }} />
                <span className="adm-bars__label">{fmtMonth(m)}</span>
              </div>
            ))}
          </div>
        </section>
      </div>
    </main>
  );
}
