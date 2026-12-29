import Link from 'next/link';
import { baseOf } from '@/lib/base';

const ITEMS = [
  ['/setari', 'General', true],
  ['/pachete', 'Pachete'],
  ['/setari/seara', 'Seara'],
  ['/site', 'Site'],
];

// Filele Setărilor: lucruri pe care le schimbi rar. „General” (parole, IBAN, bani) e doar pentru boss.
export default function SettingsNav({ zone, current }) {
  return (
    <div className="adm-evbar">
      <nav className="adm-tabline" aria-label="Setări">
        {ITEMS.filter(([, , boss]) => zone === 'boss' || !boss).map(([href, label]) => (
          <Link key={href} href={`${baseOf(zone)}${href}`} aria-current={current === href ? 'page' : undefined}>
            {label}
          </Link>
        ))}
      </nav>
    </div>
  );
}
