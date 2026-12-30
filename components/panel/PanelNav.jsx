'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { baseOf } from '@/lib/base';

// Pictogramele meniului: linii simple, aceeași grosime.
const ICONS = {
  acasa: 'M4 11l8-7 8 7v9h-5v-6h-6v6H4z',
  calendar: 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4',
  bani: 'M3 7h18v12H3zM3 11h18M7 15h3',
  setari: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM12 2v3M12 19v3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M2 12h3M19 12h3M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1',
  contracte: 'M6 3h9l4 4v14H6zM14 3v5h5M9 13h7M9 17h5',
  depozit: 'M3 8l9-5 9 5v12H3zM3 8l9 5 9-5M12 13v7',
};

// Meniul e același; Contractele și Contabilitatea le are doar boss-ul. `also`: pagini care țin de un meniu fără să fie în el.
const ITEMS = [
  { path: '', label: 'Acasă', icon: 'acasa' },
  { path: '/evenimente', label: 'Evenimente', icon: 'calendar' },
  { path: '/contracte', label: 'Contracte', icon: 'contracte', boss: true },
  { path: '/contabilitate', label: 'Contabilitate', icon: 'bani', also: ['/cheltuieli'], boss: true },
  { path: '/depozit', label: 'Depozit', icon: 'depozit' },
  // Pe telefon Setările stau sub cont, sus: jos rămân cel mult cinci.
  { path: '/pachete', label: 'Setări', icon: 'setari', also: ['/setari', '/site', '/membri', '/templates'], wide: true },
];

export default function PanelNav({ zone }) {
  const path = usePathname() || '';
  const base = baseOf(zone);
  const under = (p) => path === base + p || path.startsWith(`${base + p}/`);
  const items = ITEMS.filter((i) => zone === 'boss' || !i.boss).map((i) => ({
    ...i,
    href: base + i.path,
    active: i.path ? [i.path, ...(i.also || [])].some(under) : path === base,
  }));

  return (
    <nav className="adm-nav" aria-label="Meniu">
      {items.map(({ href, label, icon, active, wide }) => (
        <Link key={href} href={href} className={`adm-nav__item${wide ? ' adm-wide' : ''}`} aria-current={active ? 'page' : undefined}>
          <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
            <path d={ICONS[icon]} />
          </svg>
          <span>{label}</span>
        </Link>
      ))}
    </nav>
  );
}
