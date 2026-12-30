import { cookies, headers } from 'next/headers';
import { requirePanel } from '@/lib/session';
import { baseOf } from '@/lib/base';
import { getMembers } from '@/lib/store';
import { getScheduleData } from '@/lib/schedule';
import { getSchedule } from '@/lib/availability';
import { getClients, offerFor } from '@/lib/clients';
import { isView, isDay } from '@/lib/calendar';
import { prefsCookie, readPrefs } from '@/lib/calendarPrefs';
import { EVENT_STATUS_LABEL } from '@/lib/status';
import { todayInRomania, isMonth } from '@/lib/dates';
import { lineOf } from '@/lib/eventLine';
import Workspace from '@/components/panel/schedule/Workspace';

// Evenimentele, un singur loc pentru toate: Zi, Săptămână, Lună și Listă (anul întreg, în ordine). La fel pentru boss și echipă.
// Vederea aleasă ultima dată vine din cookie, deci pagina se desenează direct cu ea.
export default async function EventsView({ zone, searchParams }) {
  const session = await requirePanel(zone);
  const sp = (await searchParams) || {};
  const today = todayInRomania();
  const prefs = readPrefs((await cookies()).get(prefsCookie(zone))?.value);
  const phone = /Mobi|Android.*Mobile|iPhone/i.test((await headers()).get('user-agent') || '');
  const day = isDay(sp.zi) ? sp.zi : isMonth(sp.luna) ? `${sp.luna}-01` : today;
  const view = isView(sp.vedere) ? sp.vedere : isMonth(sp.luna) ? 'luna' : prefs.view || (phone ? 'luna' : 'saptamana');
  const q = view === 'lista' && typeof sp.q === 'string' ? sp.q.slice(0, 60) : '';
  const [data, members, schedule, clients] = await Promise.all([
    getScheduleData({ zone, view, day, today }),
    getMembers(),
    getSchedule(today),
    view === 'lista' ? getClients(today, { q }) : null,
  ]);

  // Lista: evenimentele anului, plus cele fără dată. Căutarea se uită în toți anii.
  const year = day.slice(0, 4);
  const list = clients && {
    q,
    status: Object.hasOwn(EVENT_STATUS_LABEL, sp.status) ? sp.status : '',
    rows: clients
      .filter((c) => c.event && (q || !c.date || c.date.startsWith(`${year}-`)))
      .map((c) => ({ ...lineOf(c, zone, today), offer: offerFor(c), contract: c.contract && c.contract.status !== 'anulat' ? c.contract.code : '' }))
      .sort((a, b) => (a.date || '9').localeCompare(b.date || '9') || a.startTime.localeCompare(b.startTime)),
  };

  return (
    <main className="adm-main adm-main--fill">
      <h1 className="sr-only">Evenimente</h1>
      <Workspace
        data={data}
        list={list}
        prefs={prefs}
        phone={phone}
        base={`${baseOf(zone)}/evenimente`}
        myId={zone === 'team' ? session.actor : null}
        newEvent={{ members: members.map(({ slug, name }) => ({ slug, name })), schedule }}
      />
    </main>
  );
}
