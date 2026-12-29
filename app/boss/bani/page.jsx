import Link from 'next/link';
import { requireBoss } from '@/lib/session';
import { yearReport, unpaidFees, EXPENSE_LABEL } from '@/lib/finance';
import { getMembers, leadStats } from '@/lib/store';
import { fmtEur } from '@/lib/money';
import { todayInRomania, fmtMonth, fmtDayShort, lastMonths } from '@/lib/dates';
import PanelBar from '@/components/panel/PanelBar';
import PageHead from '@/components/panel/PageHead';
import Stat from '@/components/panel/Stat';
import ContractsTable from '@/components/panel/ContractsTable';
import { getContracts, contractStats } from '@/lib/sales';

export const dynamic = 'force-dynamic';

const minus = (v) => (v ? `− ${fmtEur(v)}` : '-');

export default async function Money({ searchParams }) {
  const session = await requireBoss();
  const sp = (await searchParams) || {};
  const today = todayInRomania();
  const current = Number(today.slice(0, 4));
  const year = /^\d{4}$/.test(sp.an || '') && Math.abs(Number(sp.an) - current) <= 10 ? Number(sp.an) : current;
  const [r, unpaid, members, contracts, leads, sales] = await Promise.all([
    yearReport(year),
    unpaidFees(today),
    getMembers({ withRemoved: true }),
    getContracts({ year }),
    leadStats(today),
    contractStats(today),
  ]);
  const names = Object.fromEntries(members.map((m) => [m.slug, m.name]));
  const t = r.totals;
  const months = lastMonths(today, 12);
  const perMonth = Object.fromEntries(leads.byMonth.map((x) => [x.month, x.n]));
  const maxMonth = Math.max(1, ...months.map((m) => perMonth[m] || 0));
  const cats = Object.entries(r.generalByCategory).sort((a, b) => b[1] - a[1]);

  return (
    <>
      <PanelBar session={session} zone="boss" />
      <main className="adm-main">
        <PageHead title={`Bani ${year}`}>
          <Link href={`/boss/bani?an=${year - 1}`} className="btn btn--small btn--ghost" aria-label={`Anul ${year - 1}`}>
            {year - 1}
          </Link>
          <Link href={`/boss/bani?an=${year + 1}`} className="btn btn--small btn--ghost" aria-label={`Anul ${year + 1}`}>
            {year + 1}
          </Link>
          <Link href={`/boss/cheltuieli?an=${year}`} className="btn btn--small">
            Cheltuieli
          </Link>
        </PageHead>

        <div className="adm-stats">
          <Stat label="Venit" value={fmtEur(t.revenue)} hint={`${t.events} evenimente`} />
          <Stat label="Onorarii" value={fmtEur(t.pay)} />
          <Stat label="Cheltuieli" value={fmtEur(t.expenses)} />
          <Stat label="Amortizare" value={fmtEur(t.depreciation)} hint={t.estimated ? `din care ${fmtEur(t.estimated)} estimat` : 'pentru evenimentele terminate'} />
          <Stat label="Profit" value={fmtEur(t.profit)} tone={t.profit < 0 ? 'bad' : 'good'} />
          <Stat label="Avansuri de încasat" value={fmtEur(sales.pendingAdvanceSum)} hint={`${sales.pendingAdvances} ${sales.pendingAdvances === 1 ? 'contract' : 'contracte'}`} />
        </div>

        <div className="adm-split adm-split--main">
          <section className="adm-card">
            <h2 className="adm-h2">Pe luni</h2>
            <div className="adm-scroll">
              <table className="adm-fin">
                <thead>
                  <tr>
                    <th>Luna</th>
                    <th>Evenimente</th>
                    <th>Venit</th>
                    <th>Onorarii</th>
                    <th>Cheltuieli</th>
                    <th>Amortizare</th>
                    <th>Profit</th>
                  </tr>
                </thead>
                <tbody>
                  {r.months.map((m) => (
                    <tr key={m.month} className={m.month > today.slice(0, 7) ? 'is-future' : ''}>
                      <td>{fmtMonth(m.month)}</td>
                      <td>{m.events || '-'}</td>
                      <td>{m.revenue ? fmtEur(m.revenue) : '-'}</td>
                      <td>{minus(m.pay)}</td>
                      <td>{minus(m.expenses)}</td>
                      <td>{minus(m.depreciation)}</td>
                      <td className={m.profit < 0 ? 'is-bad' : ''}>{m.profit ? fmtEur(m.profit) : '-'}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr>
                    <td>Total</td>
                    <td>{t.events}</td>
                    <td>{fmtEur(t.revenue)}</td>
                    <td>{minus(t.pay)}</td>
                    <td>{minus(t.expenses)}</td>
                    <td>{minus(t.depreciation)}</td>
                    <td className={t.profit < 0 ? 'is-bad' : ''}>{fmtEur(t.profit)}</td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </section>
          <div className="adm-stack">
            {unpaid.length > 0 && (
              <section className="adm-card">
                <h2 className="adm-h2">Onorarii de plătit</h2>
                <ul className="adm-list">
                  {unpaid.map((p) => (
                    <li key={p.id}>
                      <strong>{fmtEur(p.amount)}</strong>
                      <span>
                        {names[p.member] || p.note || 'fără nume'} ·{' '}
                        <Link href={`/boss/evenimente/${p.eventId}?tab=bani`}>
                          {p.eventTitle}, {fmtDayShort(p.eventDate)}
                        </Link>
                      </span>
                    </li>
                  ))}
                </ul>
              </section>
            )}
            <section className="adm-card">
              <h2 className="adm-h2">Cereri de pe site, pe lună</h2>
              <p className="adm-muted adm-small">
                Luna asta: {leads.thisMonth}. {leads.conversion === null ? 'Încă nu s-a închis nicio cerere.' : `Din cererile închise, ${leads.conversion}% s-au confirmat.`}
              </p>
              <div className="adm-bars" role="img" aria-label="Cereri noi în ultimele 12 luni">
                {months.map((m) => {
                  const n = perMonth[m] || 0;
                  return (
                    <div className="adm-bars__col" key={m} title={`${fmtMonth(m)}: ${n}`}>
                      <span className="adm-bars__n">{n || ''}</span>
                      <span className="adm-bars__bar" style={{ height: `${(n / maxMonth) * 100}%` }} />
                      <span className="adm-bars__label">{fmtMonth(m)}</span>
                    </div>
                  );
                })}
              </div>
            </section>
            {cats.length > 0 && (
              <section className="adm-card">
                <h2 className="adm-h2">Cheltuieli generale</h2>
                <ul className="adm-list">
                  {cats.map(([k, v]) => (
                    <li key={k}>
                      <strong>{fmtEur(v)}</strong>
                      <span className="adm-muted">{EXPENSE_LABEL[k]}</span>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </div>
        </div>

        <section className="adm-card">
          <h2 className="adm-h2">Pe evenimente</h2>
          {r.events.length === 0 ? (
            <p className="adm-muted">Niciun eveniment în {year}.</p>
          ) : (
            <div className="adm-scroll">
              <table className="adm-fin">
                <thead>
                  <tr>
                    <th>Eveniment</th>
                    <th>Venit</th>
                    <th>Onorarii</th>
                    <th>Cheltuieli</th>
                    <th>Amortizare</th>
                    <th>Profit</th>
                  </tr>
                </thead>
                <tbody>
                  {r.events.map((e) => (
                    <tr key={e.id}>
                      <td>
                        <Link href={`/boss/evenimente/${e.id}?tab=bani`}>{e.title}</Link>
                        <span className="adm-muted adm-small">
                          {' '}
                          {fmtDayShort(e.date)}
                          {e.final ? '' : `, ${e.status}`}
                          {e.unpaid > 0 && `, ${fmtEur(e.unpaid)} de plătit`}
                        </span>
                      </td>
                      <td>{fmtEur(e.revenue)}</td>
                      <td>{minus(e.pay)}</td>
                      <td>{minus(e.expenses)}</td>
                      <td>
                        {minus(e.depreciation)}
                        {!e.final && e.depreciation > 0 && <span className="adm-muted"> *</span>}
                      </td>
                      <td className={e.profit < 0 ? 'is-bad' : ''}>{fmtEur(e.profit)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {r.events.some((e) => !e.final && e.depreciation > 0) && <p className="adm-muted adm-small">* estimat, până se termină evenimentul.</p>}
        </section>

        <section className="adm-card">
          <h2 className="adm-h2">Contracte {year}</h2>
          <ContractsTable contracts={contracts} names={names} />
        </section>

        <p className="adm-muted adm-small">
          Venitul vine din contractele evenimentelor din {year}. Amortizarea: {r.settings.years} ani, {r.settings.eventsPerYear} evenimente pe an, din Setări. Facturile și TVA-ul rămân la contabil.
        </p>
      </main>
    </>
  );
}
