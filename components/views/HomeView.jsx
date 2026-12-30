import Link from 'next/link';
import { requirePanel } from '@/lib/session';
import { baseOf } from '@/lib/base';
import { getClients, todoList, upcomingMeetings } from '@/lib/clients';
import { getMembers, leadStats } from '@/lib/store';
import { getDaysOff } from '@/lib/availability';
import { getPortalSettings } from '@/lib/portal';
import { EVENT_STATUS_LABEL } from '@/lib/status';
import { startOfWeek, addDays } from '@/lib/calendar';
import { lineOf } from '@/lib/eventLine';
import { todayInRomania, fmtDayShort, fmtMonth, lastMonths, daysUntil, relativeDay } from '@/lib/dates';
import PageHead from '@/components/panel/PageHead';
import CalledButton from '@/components/panel/CalledButton';
import EventLine from '@/components/panel/EventLine';

// Zilele libere puse una după alta, de același om, devin o perioadă: „sâm., 2 ian. - lun., 4 ian.”.
function periods(off) {
  const out = [];
  for (const o of [...off].sort((a, b) => (a.slug + a.day < b.slug + b.day ? -1 : 1))) {
    const last = out.at(-1);
    if (last && last.slug === o.slug && last.note === o.note && daysUntil(o.day, last.to) === 1) last.to = o.day;
    else out.push({ slug: o.slug, note: o.note, from: o.day, to: o.day });
  }
  return out.sort((a, b) => (a.from < b.from ? -1 : 1));
}

// Acasă, la fel pentru boss și echipă: săptămâna curentă, alertele, întâlnirile și cine nu poate.
// Cifrele anului sunt jos, doar la boss. Banii au pagina lor, Contabilitate.
export default async function HomeView({ zone }) {
  const session = await requirePanel(zone);
  const boss = zone === 'boss';
  const base = baseOf(zone);
  const today = todayInRomania();
  const [clients, members, off, settings, leads] = await Promise.all([
    getClients(today),
    getMembers({ withRemoved: true }),
    getDaysOff({ from: today }),
    getPortalSettings(),
    boss ? leadStats(today) : null,
  ]);
  const names = Object.fromEntries(members.map((m) => [m.slug, m.name]));
  const eventOf = Object.fromEntries(clients.map((c) => [c.lead.id, c.event?.id]));
  const alerts = todoList(clients, today, { settings, boss });
  const meetings = upcomingMeetings(clients, today);
  const away = periods(off.filter((o) => names[o.slug] && daysUntil(o.day, today) <= 30));

  const from = startOfWeek(today);
  const to = addDays(from, 6);
  const dated = clients
    .filter((c) => c.event?.date && c.status !== 'anulat')
    .sort((a, b) => (a.event.date + a.event.startTime).localeCompare(b.event.date + b.event.startTime));
  const week = dated.filter((c) => c.event.date >= from && c.event.date <= to);
  const next = dated.find((c) => c.event.date > to);
  const line = (c) => {
    const e = lineOf(c, zone, today);
    return <EventLine key={e.id} e={e} names={names} right={<span className={`adm-st adm-st--${e.shown}`}>{EVENT_STATUS_LABEL[e.shown]}</span>} />;
  };

  const year = today.slice(0, 4);
  const ofYear = dated.filter((c) => c.event.date.startsWith(year) && ['confirmat', 'terminat'].includes(c.status));
  const months = lastMonths(today, 12);
  const most = boss ? Math.max(1, ...months.map((m) => leads.byMonth[m] || 0)) : 1;

  return (
    <main className="adm-main">
      <PageHead title={boss ? 'Acasă' : `Salut, ${session.actorName}`} />
      <div className="adm-home">
        <section className="adm-card">
          <div className="adm-offer__top">
            <h2 className="adm-h2">Săptămâna curentă</h2>
            <Link href={`${base}/evenimente?vedere=lista`} className="adm-link">
              Toate evenimentele
            </Link>
          </div>
          {week.length > 0 ? (
            <ul>{week.map(line)}</ul>
          ) : (
            <p className="adm-muted">Niciun eveniment săptămâna asta.{next ? ` Urmează, ${relativeDay(daysUntil(next.event.date, today))}:` : ''}</p>
          )}
          {week.length === 0 && next && <ul>{line(next)}</ul>}
        </section>

        <section className="adm-card">
          <h2 className="adm-h2">Alerte</h2>
          {alerts.length === 0 ? (
            <p className="adm-muted">Nimic de făcut acum. Cererile de pe site apar aici singure.</p>
          ) : (
            <ul className="adm-todo">
              {alerts.map((t) => (
                <li key={`${t.id}-${t.rank}`}>
                  <Link href={`${base}/evenimente/${eventOf[t.id]}${t.tab ? `?tab=${t.tab}` : ''}`}>
                    <strong>{t.text}</strong>
                    {t.note && <span className="adm-muted adm-small">{t.note}</span>}
                  </Link>
                  {t.rank === 0 ? <CalledButton eventId={eventOf[t.id]} name={t.name} /> : <span className={`adm-st adm-st--${t.status}`}>{EVENT_STATUS_LABEL[t.status]}</span>}
                </li>
              ))}
            </ul>
          )}
        </section>

        <div className="adm-home__side">
          <section className="adm-card">
            <h2 className="adm-h2">Întâlniri</h2>
            {meetings.length === 0 ? (
              <p className="adm-muted">Nicio întâlnire în următoarele 7 zile.</p>
            ) : (
              <ul className="adm-todo">
                {meetings.map((c) => (
                  <li key={c.lead.id}>
                    <Link href={`${base}/evenimente/${c.event?.id}`}>
                      <strong>{c.lead.name}</strong>
                      <span className="adm-muted adm-small">
                        {fmtDayShort(c.lead.meetingAt.slice(0, 10))}, {c.lead.meetingAt.slice(11, 16)}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
          <section className="adm-card">
            <h2 className="adm-h2">Cine nu poate</h2>
            {away.length === 0 ? (
              <p className="adm-muted">Toată lumea poate în următoarele 30 de zile.</p>
            ) : (
              <ul className="adm-todo">
                {away.map((p) => (
                  <li key={p.slug + p.from}>
                    <Link href={`${base}/evenimente?vedere=luna&zi=${p.from}`}>
                      <strong>{names[p.slug]}</strong>
                      <span className="adm-muted adm-small">
                        {fmtDayShort(p.from)}
                        {p.to !== p.from && ` - ${fmtDayShort(p.to)}`}
                        {p.note && ` · ${p.note}`}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>

      {boss && (
        <section className="adm-card adm-home__year">
          <h2 className="adm-h2">Anul {year}</h2>
          <dl className="adm-facts">
            <div>
              <dt>Evenimente ținute</dt>
              <dd>{ofYear.filter((c) => c.event.date < today).length}</dd>
            </div>
            <div>
              <dt>Confirmate, urmează anul ăsta</dt>
              <dd>{ofYear.filter((c) => c.event.date >= today).length}</dd>
            </div>
            <div>
              <dt>Cereri de pe site, luna asta</dt>
              <dd>{leads.byMonth[today.slice(0, 7)] || 0}</dd>
            </div>
            <div>
              <dt>Cereri confirmate, din cele închise</dt>
              <dd>{leads.conversion === null ? 'încă niciuna închisă' : `${leads.conversion}%`}</dd>
            </div>
          </dl>
          {months.some((m) => leads.byMonth[m]) && (
            <>
              <h3 className="adm-muted adm-small adm-section">Cereri de pe site pe luni</h3>
              <div className="adm-bars" role="img" aria-label={`Cereri pe lună: ${months.map((m) => `${fmtMonth(m)} ${leads.byMonth[m] || 0}`).join(', ')}`}>
                {months.map((m) => (
                  <div className="adm-bars__col" key={m}>
                    <span className="adm-bars__n">{leads.byMonth[m] || ''}</span>
                    <span className="adm-bars__bar" style={{ height: `${((leads.byMonth[m] || 0) / most) * 100}px` }} />
                    <span className="adm-bars__label">{fmtMonth(m)}</span>
                  </div>
                ))}
              </div>
            </>
          )}
        </section>
      )}
    </main>
  );
}
