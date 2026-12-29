import { requirePanel } from '@/lib/session';
import { baseOf } from '@/lib/base';
import { getMembers } from '@/lib/store';
import { getScheduleData } from '@/lib/schedule';
import { getSchedule } from '@/lib/availability';
import { isView, isDay } from '@/lib/calendar';
import { todayInRomania, isMonth } from '@/lib/dates';
import PanelBar from '@/components/panel/PanelBar';
import Workspace from '@/components/panel/schedule/Workspace';

// Calendarul, același pentru boss și echipă: evenimentele, întâlnirile cu clienții și zilele în care oamenii nu pot.
export default async function CalendarView({ zone, searchParams }) {
  const session = await requirePanel(zone);
  const sp = (await searchParams) || {};
  const today = todayInRomania();
  const day = isDay(sp.zi) ? sp.zi : isMonth(sp.luna) ? `${sp.luna}-01` : today;
  const view = isView(sp.vedere) ? sp.vedere : isMonth(sp.luna) ? 'luna' : 'saptamana';
  const [data, members, schedule] = await Promise.all([getScheduleData({ zone, view, day, today }), getMembers(), getSchedule(today)]);

  return (
    <>
      <PanelBar session={session} zone={zone} />
      <main className="adm-main adm-main--fill">
        <h1 className="sr-only">Calendar</h1>
        <Workspace
          data={data}
          base={`${baseOf(zone)}/calendar`}
          myId={zone === 'team' ? session.actor : null}
          explicitView={isView(sp.vedere) || isMonth(sp.luna)}
          newEvent={{ members: members.map(({ slug, name }) => ({ slug, name })), schedule }}
        />
      </main>
    </>
  );
}
