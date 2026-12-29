import { requirePanel } from '@/lib/session';
import { getPackages } from '@/lib/sales';
import SettingsShell from './SettingsShell';
import PackagesEditor from '@/components/panel/PackagesEditor';

export default async function PackagesView({ zone }) {
  await requirePanel(zone);
  const packages = await getPackages();
  return (
    <SettingsShell zone={zone} current="/pachete" lead="De aici pornește orice ofertă. Într-o ofertă poți schimba prețul doar pentru evenimentul acela.">
      <PackagesEditor packages={packages} />
    </SettingsShell>
  );
}
