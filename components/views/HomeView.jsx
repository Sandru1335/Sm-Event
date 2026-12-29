import Link from 'next/link';
import { requirePanel } from '@/lib/session';
import { baseOf } from '@/lib/base';
import { getClients, todoList, upcomingMeetings } from '@/lib/clients';
import { getMembers } from '@/lib/store';
import { getDaysOff } from '@/lib/availability';
import { EVENT_STATUS_LABEL } from '@/lib/events';
import { todayInRomania, fmtDayShort, daysUntil, relativeDay } from '@/lib/dates';
import PanelBar from '@/components/panel/PanelBar';
import PageHead from '@/components/panel/PageHead';
import CalledButton from '@/components/panel/CalledButton';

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

// Acasă, la fel pentru boss și echipă: ce ai de făcut, ce urmează, cu cine te întâlnești și cine nu poate.
export default async function HomeView({ zone }) {
  const session = await requirePanel(zone);
  const base = baseOf(zone);
  const today = todayInRomania();
  const [clients, members, off] = await Promise.all([getClients(today), getMembers({ withRemoved: true }), getDaysOff({ from: today })]);
  const names = Object.fromEntries(members.map((m) => [m.slug, m.name]));
  const eventOf = Object.fromEntries(clients.map((c) => [c.lead.id, c.event?.id]));
  const todo = todoList(clients, today);
  const meetings = upcomingMeetings(clients, today);
  const next = clients
    .filter((c) => c.event && c.event.date && c.event.date >= today && c.status !== 'anulat')
    .sort((a, b) => (a.event.date + a.event.startTime).localeCompare(b.event.date + b.event.startTime))
    .slice(0, 10);
  const away = periods(off.filter((o) => names[o.slug] && daysUntil(o.day, today) <= 30));

  return (
    <>
      <PanelBar session={session} zone={zone} />
      <main className="adm-main">
        <PageHead title={zone === 'boss' ? 'Acasă' : `Salut, ${session.actorName}`} />
        <div className="adm-home">
          <section className="adm-card">
            <h2 className="adm-h2">De făcut</h2>
            {todo.length === 0 ? (
              <p className="adm-muted">Nimic urgent. Cererile de pe site apar aici singure.</p>
            ) : (
              <ul className="adm-todo">
                {todo.map((t) => (
                  <li key={`${t.id}-${t.rank}`}>
                    <Link href={`${base}/evenimente/${eventOf[t.id]}${t.tab ? `?tab=${t.tab}` : ''}`}>
                      <strong>{t.text}</strong>
                      {t.note && <span className="adm-muted adm-small">{t.note}</span>}
                    </Link>
                    {t.rank === 0 && <CalledButton eventId={eventOf[t.id]} name={t.name} />}
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="adm-card">
            <h2 className="adm-h2">Ce urmează</h2>
            {next.length === 0 ? (
              <p className="adm-muted">
                Niciun eveniment de acum încolo. Pui unul din <Link href={`${base}/calendar`}>Calendar</Link>.
              </p>
            ) : (
              <ul className="adm-todo">
                {next.map((c) => (
                  <li key={c.event.id}>
                    <Link href={`${base}/evenimente/${c.event.id}`}>
                      <strong>{c.event.title}</strong>
                      <span className="adm-muted adm-small">
                        {[
                          `${fmtDayShort(c.event.date)}${c.event.startTime ? `, ${c.event.startTime}` : ''}`,
                          relativeDay(daysUntil(c.event.date, today)),
                          c.event.crew.map((s) => names[s] || s).join(', ') || 'fără echipă',
                        ].join(' · ')}
                      </span>
                    </Link>
                    <span className={`adm-st adm-st--${c.status}`}>{EVENT_STATUS_LABEL[c.status]}</span>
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
                      <Link href={`${base}/calendar?vedere=luna&zi=${p.from}`}>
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
      </main>
    </>
  );
}
