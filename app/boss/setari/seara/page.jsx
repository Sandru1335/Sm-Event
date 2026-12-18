import { requireBoss } from '@/lib/session';
import { getPlanSettings, TEMPLATE_TYPES } from '@/lib/planning';
import PanelBar from '@/components/panel/PanelBar';
import SettingsNav from '@/components/panel/SettingsNav';
import PlanSettings from '@/components/panel/PlanSettings';

export const dynamic = 'force-dynamic';

export default async function EveningSettingsPage() {
  const session = await requireBoss();
  const settings = await getPlanSettings();

  return (
    <>
      <PanelBar session={session} zone="boss" />
      <main className="adm-main">
        <h1 className="adm-title">Setări</h1>
        <SettingsNav current="/boss/setari/seara" />
        <p className="adm-muted adm-lead">Cum arată planul serii pe pagina clientului și ce pregătește echipa la fiecare eveniment.</p>
        <PlanSettings initial={settings} types={TEMPLATE_TYPES} />
      </main>
    </>
  );
}
