import Link from 'next/link';
import { requireBoss } from '@/lib/session';
import { yearReport, unpaidFees, EXPENSE_LABEL } from '@/lib/finance';
import { getMembers } from '@/lib/store';
import { fmtEur } from '@/lib/money';
import { todayInRomania, fmtMonth, fmtDayShort } from '@/lib/dates';
import PanelBar from '@/components/panel/PanelBar';
import Stat from '@/components/panel/Stat';
import ContractsTable from '@/components/panel/ContractsTable';
import { getContracts } from '@/lib/sales';

export const dynamic = 'force-dynamic';

const minus = (v) => (v ? `− ${fmtEur(v)}` : '-');

export default async function Money({ searchParams }) {
  const session = await requireBoss();
  const sp = (await searchParams) || {};
  const today = todayInRomania();
  const current = Number(today.slice(0, 4));
  const year = /^\d{4}$/.test(sp.an || '') && Math.abs(Number(sp.an) - current) <= 10 ? Number(sp.an) : current;
  const [r, unpaid, members, contracts] = await Promise.all([yearReport(year), unpaidFees(today), getMembers({ withRemoved: true }), getContracts({ year })]);
  const names = Object.fromEntries(members.map((m) => [m.slug, m.name]));
  const t = r.totals;
  const cats = Object.entries(r.generalByCategory).sort((a, b) => b[1] - a[1]);

  return (
    <>
      <PanelBar session={session} zone="boss" />
      <main className="adm-main adm-main--wide">
        <h1 className="adm-title">Bani {year}</h1>
        <p className="adm-muted adm-lead">
          Venitul vine din contractele evenimentelor din {year}. Se scad onorariile, cheltuielile și amortizarea echipamentului. Facturile și TVA-ul rămân la contabil.
        </p>
        <div className="adm-tabs">
          <Link href={`/boss/bani?an=${year - 1}`} className="chip">
            ‹ {year - 1}
          </Link>
          {year !== current && (
            <Link href="/boss/bani" className="chip">
              Anul ăsta
            </Link>
          )}
          <Link href={`/boss/bani?an=${year + 1}`} className="chip">
            {year + 1} ›
          </Link>
          <Link href={`/boss/cheltuieli?an=${year}`} className="chip">
            Cheltuieli
          </Link>
        </div>

        <div className="adm-stats adm-stats--5">
          <Stat label="Venit" value={fmtEur(t.revenue)} hint={`${t.events} evenimente`} />
          <Stat label="Onorarii" value={fmtEur(t.pay)} />
          <Stat label="Cheltuieli" value={fmtEur(t.expenses)} />
          <Stat label="Amortizare" value={fmtEur(t.depreciation)} hint={t.estimated ? `din care ${fmtEur(t.estimated)} estimat` : 'pentru evenimentele terminate'} />
          <Stat label="Profit" value={fmtEur(t.profit)} tone={t.profit < 0 ? 'bad' : 'good'} />
        </div>

        {unpaid.length > 0 && (
          <section className="adm-card adm-alert adm-section">
            <h2 className="adm-h2">Onorarii de plătit</h2>
            <ul className="adm-list">
              {unpaid.map((p) => (
                <li key={p.id}>
                  <strong>{fmtEur(p.amount)}</strong>
                  <span>
                    {names[p.member] || p.note || 'fără nume'} ·{' '}
                    <Link href={`/boss/evenimente/${p.eventId}`}>
                      {p.eventTitle}, {fmtDayShort(p.eventDate)}
                    </Link>
                  </span>
                </li>
              ))}
            </ul>
          </section>
        )}

        <section className="adm-card adm-section">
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

        <section className="adm-card adm-section">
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
                        <Link href={`/boss/evenimente/${e.id}`}>{e.title}</Link>
                        <span className="adm-muted adm-small">
                          {' '}
                          {fmtDayShort(e.date)}
                          {e.status === 'neconfirmat' ? ', neconfirmat' : e.final ? '' : ', urmează'}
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
          {r.events.some((e) => !e.final && e.depreciation > 0) && <p className="adm-muted adm-small">* estimat, până treci evenimentul la „terminat”.</p>}
        </section>

        {cats.length > 0 && (
          <section className="adm-card adm-section">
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

        <section className="adm-card adm-section">
          <h2 className="adm-h2">Contracte {year}</h2>
          <ContractsTable contracts={contracts} names={names} />
        </section>

        <p className="adm-muted adm-small adm-section">
          Amortizare: {r.settings.years} ani, {r.settings.eventsPerYear} evenimente pe an. Se schimbă din Setări.
        </p>
      </main>
    </>
  );
}
