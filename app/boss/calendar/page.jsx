import { requireBoss } from '@/lib/session';
import { getMembers } from '@/lib/store';
import { getScheduleData } from '@/lib/schedule';
import { getSchedule } from '@/lib/availability';
import { isView, isDay } from '@/lib/calendar';
import { todayInRomania, isMonth } from '@/lib/dates';
import PanelBar from '@/components/panel/PanelBar';
import Workspace from '@/components/panel/schedule/Workspace';

export const dynamic = 'force-dynamic';

// Calendarul boss-ului: toate evenimentele, întâlnirile cu clienții și zilele în care oamenii nu pot.
// Evenimentele noi se pun de aici. Cele fără dată stau în Evenimente.
export default async function BossCalendar({ searchParams }) {
  const session = await requireBoss();
  const sp = (await searchParams) || {};
  const today = todayInRomania();
  const day = isDay(sp.zi) ? sp.zi : isMonth(sp.luna) ? `${sp.luna}-01` : today;
  const view = isView(sp.vedere) ? sp.vedere : isMonth(sp.luna) ? 'luna' : 'zi';
  const [data, members, schedule] = await Promise.all([getScheduleData({ zone: 'boss', view, day, today }), getMembers(), getSchedule(today)]);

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
      </main>
    </>
  );
}
