import { requireBoss } from '@/lib/session';
import { getPortalSettings } from '@/lib/portal';
import { getSeries, nextContractNumber } from '@/lib/sales';
import { todayInRomania } from '@/lib/dates';
import SettingsShell from '@/components/views/SettingsShell';
import CompanySettings from '@/components/panel/CompanySettings';

export const dynamic = 'force-dynamic';

export default async function Page() {
  await requireBoss();
  const year = Number(todayInRomania().slice(0, 4));
  const [{ terms, ...portal }, series] = await Promise.all([getPortalSettings(), getSeries()]);
  const next = await nextContractNumber(series, year);
  return (
    <SettingsShell zone="boss" current="/setari/firma">
      <CompanySettings key={`${series}-${next}`} portal={portal} series={series} year={year} next={next} />
    </SettingsShell>
  );
}
