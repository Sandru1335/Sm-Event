import { requireTeam } from '@/lib/session';
import { getScheduleData } from '@/lib/schedule';
import { isView, isDay } from '@/lib/calendar';
import { todayInRomania, isMonth } from '@/lib/dates';
import PanelBar from '@/components/panel/PanelBar';
import Scheduler from '@/components/panel/Scheduler';

export const dynamic = 'force-dynamic';

// Calendarul echipei: pornește cu „Doar eu”. Fără bani și fără clienți noi; doar evenimentele și zilele libere.
export default async function EventsPage({ searchParams }) {
  const session = await requireTeam();
  const sp = (await searchParams) || {};
  const today = todayInRomania();
  const day = isDay(sp.zi) ? sp.zi : isMonth(sp.luna) ? `${sp.luna}-01` : today;
  const view = isView(sp.vedere) ? sp.vedere : 'luna';
  const data = await getScheduleData({ zone: 'team', view, day, today });

  return (
    <>
      <PanelBar session={session} zone="team" />
      <main className="adm-main adm-main--wide">
        <h1 className="sr-only">Evenimente</h1>
        <Scheduler data={data} base="/echipa/evenimente" myId={session.actor} explicitView={isView(sp.vedere)} />
      </main>
    </>
  );
}
