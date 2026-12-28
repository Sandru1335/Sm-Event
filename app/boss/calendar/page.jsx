import { requireBoss } from '@/lib/session';
import { getMembers } from '@/lib/store';
import { getScheduleData } from '@/lib/schedule';
import { getSchedule } from '@/lib/availability';
import { isView, isDay } from '@/lib/calendar';
import { todayInRomania, isMonth } from '@/lib/dates';
import PanelBar from '@/components/panel/PanelBar';
import Workspace from '@/components/panel/schedule/Workspace';
import EventRow from '@/components/panel/EventRow';

export const dynamic = 'force-dynamic';

// Calendarul boss-ului: toate evenimentele, întâlnirile cu clienții și zilele în care oamenii nu pot.
// De aici se adaugă și evenimentele fără ofertă.
export default async function BossCalendar({ searchParams }) {
  const session = await requireBoss();
  const sp = (await searchParams) || {};
  const today = todayInRomania();
  const day = isDay(sp.zi) ? sp.zi : isMonth(sp.luna) ? `${sp.luna}-01` : today;
  const view = isView(sp.vedere) ? sp.vedere : isMonth(sp.luna) ? 'luna' : 'zi';
  const [data, members, schedule] = await Promise.all([getScheduleData({ zone: 'boss', view, day, today }), getMembers(), getSchedule(today)]);
  const names = Object.fromEntries(data.people.map((p) => [p.slug, p.name]));

  return (
    <>
      <PanelBar session={session} zone="boss" />
      <main className="adm-main adm-main--wide">
        <h1 className="sr-only">Calendar</h1>
        <Workspace
          data={data}
          base="/boss/calendar"
          explicitView={isView(sp.vedere) || isMonth(sp.luna)}
          newEvent={{ members: members.map(({ slug, name }) => ({ slug, name })), schedule }}
        />

        {data.undated.length > 0 && (
          <section className="adm-section">
            <h2 className="adm-h2">Fără dată</h2>
            <ul className="adm-evs">
              {data.undated.map((e) => (
                <EventRow key={e.id} e={e} names={names} today={today} base="/boss/calendar" />
              ))}
            </ul>
          </section>
        )}
      </main>
    </>
  );
}
