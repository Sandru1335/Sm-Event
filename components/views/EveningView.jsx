import { requirePanel } from '@/lib/session';
import { getPlanSettings, TEMPLATE_TYPES } from '@/lib/planning';
import SettingsShell from './SettingsShell';
import PlanSettings from '@/components/panel/PlanSettings';

export default async function EveningView({ zone }) {
  const session = await requirePanel(zone);
  const settings = await getPlanSettings();
  return (
    <SettingsShell session={session} zone={zone} current="/setari/seara" lead="Cum arată planul serii pe pagina clientului și ce pregătește echipa la fiecare eveniment.">
      <PlanSettings initial={settings} types={TEMPLATE_TYPES} />
    </SettingsShell>
  );
}
