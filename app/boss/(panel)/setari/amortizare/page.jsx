import { requireBoss } from '@/lib/session';
import { getDepreciationSettings, depreciationByEquipment } from '@/lib/finance';
import { getEquipment } from '@/lib/warehouse';
import SettingsShell from '@/components/views/SettingsShell';
import DepreciationSettings from '@/components/panel/DepreciationSettings';

export const dynamic = 'force-dynamic';

export default async function Page() {
  await requireBoss();
  const [dep, stock, by] = await Promise.all([getDepreciationSettings(), getEquipment({ money: true }), depreciationByEquipment()]);
  return (
    <SettingsShell zone="boss" current="/setari/amortizare">
      <DepreciationSettings
        years={dep.years}
        eventsPerYear={dep.eventsPerYear}
        items={stock.map((i) => ({ id: i.id, name: i.name, qty: i.qty, purchasePrice: i.purchasePrice, depreciated: by[i.id] || 0 }))}
      />
    </SettingsShell>
  );
}
