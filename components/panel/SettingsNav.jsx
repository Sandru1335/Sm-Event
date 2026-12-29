import { baseOf } from '@/lib/base';
import Tabs from '@/components/Tabs';

// Filele Setărilor: lucruri pe care le schimbi rar. Cele cu bani, parole și mesaje sunt doar la boss.
const ITEMS = [
  ['/pachete', 'Pachete'],
  ['/setari/seara', 'Seara'],
  ['/site', 'Site'],
  ['/setari/firma', 'Firma', true],
  ['/setari/mesaje', 'Mesaje', true],
  ['/setari/amortizare', 'Amortizare', true],
  ['/setari', 'Parole și Google', true],
];

export default function SettingsNav({ zone, current }) {
  const base = baseOf(zone);
  return (
    <div className="adm-evbar">
      <Tabs label="Setări" current={base + current} items={ITEMS.filter(([, , boss]) => zone === 'boss' || !boss).map(([href, label]) => [base + href, label])} />
    </div>
  );
}
