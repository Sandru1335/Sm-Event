import { requirePanel } from '@/lib/session';
import { getPlanSettings, TEMPLATE_TYPES } from '@/lib/planning';
import SettingsShell from './SettingsShell';
import PlanSettings from '@/components/panel/PlanSettings';

export default async function EveningView({ zone }) {
  await requirePanel(zone);
  const settings = await getPlanSettings();
  return (
    <SettingsShell zone={zone} current="/setari/seara">
      <PlanSettings initial={settings} types={TEMPLATE_TYPES} />
    </SettingsShell>
  );
}
