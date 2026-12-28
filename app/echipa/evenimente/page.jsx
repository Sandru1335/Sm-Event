import { requireTeam } from '@/lib/session';
import { getMembers } from '@/lib/store';
import { getScheduleData } from '@/lib/schedule';
import { getSchedule } from '@/lib/availability';
import { isView, isDay } from '@/lib/calendar';
import { todayInRomania, isMonth } from '@/lib/dates';
import PanelBar from '@/components/panel/PanelBar';
import Workspace from '@/components/panel/schedule/Workspace';

export const dynamic = 'force-dynamic';

// Calendarul echipei: pornește cu „Doar eu”. Fără bani. Oricine din echipă adaugă și șterge evenimente
// și își pune zilele în care nu poate.
export default async function EventsPage({ searchParams }) {
  const session = await requireTeam();
  const sp = (await searchParams) || {};
  const today = todayInRomania();
  const day = isDay(sp.zi) ? sp.zi : isMonth(sp.luna) ? `${sp.luna}-01` : today;
  const view = isView(sp.vedere) ? sp.vedere : isMonth(sp.luna) ? 'luna' : 'zi';
  const [data, members, schedule] = await Promise.all([getScheduleData({ zone: 'team', view, day, today }), getMembers(), getSchedule(today)]);

  return (
    <>
      <PanelBar session={session} zone="team" />
      <main className="adm-main adm-main--wide">
        <h1 className="sr-only">Evenimente</h1>
        <Workspace
          data={data}
          base="/echipa/evenimente"
          myId={session.actor}
          explicitView={isView(sp.vedere) || isMonth(sp.luna)}
          newEvent={{ members: members.map(({ slug, name }) => ({ slug, name })), schedule }}
        />
      </main>
    </>
  );
}
