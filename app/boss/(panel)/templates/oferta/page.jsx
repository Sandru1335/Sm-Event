import { requireBoss } from '@/lib/session';
import { getTemplates } from '@/lib/templateStore';
import { getPackages } from '@/lib/sales';
import SettingsShell from '@/components/views/SettingsShell';
import OfferTemplate from '@/components/panel/OfferTemplate';

export const dynamic = 'force-dynamic';

export default async function Page() {
  await requireBoss();
  const [{ offer }, packages] = await Promise.all([getTemplates(), getPackages({ activeOnly: true })]);
  return (
    <SettingsShell zone="boss" current="/templates/oferta" lead="Cu ce pornește fiecare ofertă nouă, făcută de tine sau de echipă.">
      <OfferTemplate template={offer} packages={packages} />
    </SettingsShell>
  );
}
