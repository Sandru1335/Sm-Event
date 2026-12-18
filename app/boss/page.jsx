import Link from 'next/link';
import { requireBoss } from '@/lib/session';
import { getClients, todoList, upcomingMeetings } from '@/lib/clients';
import { leadStats, getActivity, getMembers } from '@/lib/store';
import { contractStats } from '@/lib/sales';
import { yearReport, unpaidFees } from '@/lib/finance';
import { fmtEur } from '@/lib/money';
import { todayInRomania, fmtWhen, fmtMonth, lastMonths, fmtDayShort, daysUntil, relativeDay } from '@/lib/dates';
import Stat from '@/components/panel/Stat';
import PanelBar from '@/components/panel/PanelBar';

export const dynamic = 'force-dynamic';

export default async function BossHome() {
  const session = await requireBoss();
  const today = todayInRomania();
  const [clients, stats, money, activity, members, report, unpaid] = await Promise.all([
    getClients(today),
    leadStats(today),
    contractStats(today),
    getActivity(15),
    getMembers({ withRemoved: true }),
    yearReport(Number(today.slice(0, 4))),
    unpaidFees(today),
  ]);
  const names = Object.fromEntries(members.map((m) => [m.slug, m.name]));
  const todo = todoList(clients, today);
  const meetings = upcomingMeetings(clients, today);
  const week = clients
    .filter((c) => c.event && c.event.status !== 'anulat' && c.event.date && c.event.date >= today && daysUntil(c.event.date, today) <= 7)
    .sort((a, b) => (a.event.date < b.event.date ? -1 : 1));

  const months = lastMonths(today, 12);
  const perMonth = Object.fromEntries(stats.byMonth.map((r) => [r.month, r.n]));
  const maxMonth = Math.max(1, ...months.map((m) => perMonth[m] || 0));

  return (
    <>
      <PanelBar session={session} zone="boss" />
      <main className="adm-main adm-main--wide">
        <h1 className="adm-title">Acasă</h1>

        <div className="adm-today">
          <section className="adm-card adm-today__todo">
            <h2 className="adm-h2">De făcut azi</h2>
            {todo.length === 0 ? (
              <p className="adm-muted">Nimic urgent. Clienții noi apar aici singuri.</p>
            ) : (
              <ul className="adm-todo">
                {todo.map((t) => (
                  <li key={`${t.id}-${t.rank}`}>
                    <Link href={`/boss/clienti/${t.id}`}>
                      <strong>{t.text}</strong>
                      {t.note && <span className="adm-muted adm-small">{t.note}</span>}
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <div className="adm-today__side">
            <section className="adm-card">
              <h2 className="adm-h2">Săptămâna asta</h2>
              {week.length === 0 ? (
                <p className="adm-muted">Niciun eveniment în următoarele 7 zile.</p>
              ) : (
                <ul className="adm-todo">
                  {week.map((c) => (
                    <li key={c.lead.id}>
                      <Link href={`/boss/clienti/${c.lead.id}?tab=eveniment`}>
                        <strong>{c.event.title}</strong>
                        <span className="adm-muted adm-small">
                          {fmtDayShort(c.event.date)} · {relativeDay(daysUntil(c.event.date, today))}
                          {c.event.crew.length > 0 && ` · ${c.event.crew.map((s) => names[s] || s).join(', ')}`}
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </section>
            {meetings.length > 0 && (
              <section className="adm-card">
                <h2 className="adm-h2">Întâlniri</h2>
                <ul className="adm-todo">
                  {meetings.map((c) => (
                    <li key={c.lead.id}>
                      <Link href={`/boss/clienti/${c.lead.id}`}>
                        <strong>{c.lead.name}</strong>
                        <span className="adm-muted adm-small">
                          {fmtDayShort(c.lead.meetingAt.slice(0, 10))}, {c.lead.meetingAt.slice(11, 16)}
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </div>
        </div>

        <h2 className="adm-h2 adm-section">Cifrele anului</h2>

        <div className="adm-stats adm-stats--5">
          <Stat label="Clienți noi luna asta" value={stats.thisMonth} />
          <Stat label="Rată de confirmare" value={stats.conversion === null ? '-' : `${stats.conversion}%`} hint="din clienții închiși" />
          <Stat label={`Contracte ${money.year}`} value={money.count} hint={fmtEur(money.total)} />
          <Stat label="Avansuri de încasat" value={fmtEur(money.pendingAdvanceSum)} hint={`${money.pendingAdvances} ${money.pendingAdvances === 1 ? 'contract' : 'contracte'}`} />
          <Stat
            label={`Profit ${report.year}`}
            value={fmtEur(report.totals.profit)}
            hint={unpaid.length ? `${unpaid.length} ${unpaid.length === 1 ? 'onorariu' : 'onorarii'} de plătit` : `venit ${fmtEur(report.totals.revenue)}`}
          />
        </div>

        <div className="adm-dash">
          <section className="adm-card adm-dash__wide">
            <h2 className="adm-h2">Clienți noi pe lună</h2>
            <div className="adm-bars" role="img" aria-label="Clienți noi în ultimele 12 luni">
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

          <section className="adm-card adm-dash__wide">
            <h2 className="adm-h2">Ultimele schimbări</h2>
            {activity.length === 0 ? (
              <p className="adm-muted">Nimic încă.</p>
            ) : (
              <ul className="adm-activity">
                {activity.map((a) => (
                  <li key={a.id}>
                    <time className="adm-muted adm-small" dateTime={a.at}>
                      {fmtWhen(a.at)}
                    </time>
                    <span>
                      <strong>{a.actor}</strong> {a.action}
                      {a.target && ` · ${names[a.target] || a.target}`}
                      {a.detail && <span className="adm-muted"> ({a.detail})</span>}
                    </span>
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
