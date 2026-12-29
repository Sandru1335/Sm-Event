import { requirePanel } from '@/lib/session';
import { getPackages } from '@/lib/sales';
import SettingsShell from './SettingsShell';
import PackagesEditor from '@/components/panel/PackagesEditor';

export default async function PackagesView({ zone }) {
  const session = await requirePanel(zone);
  const packages = await getPackages();
  return (
    <SettingsShell session={session} zone={zone} current="/pachete" lead="Prețurile standard, de la care pornește orice ofertă. Într-o ofertă le poți schimba doar pentru evenimentul acela.">
      <PackagesEditor packages={packages} />
    </SettingsShell>
  );
}
