'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

// Pictogramele meniului: linii simple, aceeași grosime.
const ICONS = {
  acasa: 'M4 11l8-7 8 7v9h-5v-6h-6v6H4z',
  clienti: 'M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zm-7 10c0-4 3-6 7-6s7 2 7 6M17 11a3 3 0 1 0 0-6M19 15c2 1 3 3 3 6',
  calendar: 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4',
  bani: 'M3 7h18v12H3zM3 11h18M7 15h3',
  setari: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM12 2v3M12 19v3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M2 12h3M19 12h3M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1',
  evenimente: 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4',
  depozit: 'M3 8l9-5 9 5v12H3zM3 8l9 5 9-5M12 13v7',
};

export const BOSS_NAV = [
  ['/boss', 'Acasă', 'acasa'],
  ['/boss/clienti', 'Clienți', 'clienti'],
  ['/boss/calendar', 'Calendar', 'calendar'],
  ['/boss/bani', 'Bani', 'bani'],
  ['/boss/setari', 'Setări', 'setari'],
];
export const TEAM_NAV = [
  ['/echipa', 'Acasă', 'acasa'],
  ['/echipa/evenimente', 'Evenimente', 'evenimente'],
  ['/echipa/depozit', 'Depozit', 'depozit'],
];

// Pagini care țin de un meniu fără să fie în el (oferta ține de Clienți, pachetele de Setări).
const BELONGS = {
  '/boss/clienti': ['/boss/oferte', '/boss/contracte'],
  '/boss/bani': ['/boss/cheltuieli'],
  '/boss/setari': ['/boss/pachete', '/boss/site'],
};

export default function PanelNav({ zone }) {
  const path = usePathname() || '';
  const items = zone === 'boss' ? BOSS_NAV : TEAM_NAV;
  const home = items[0][0];
  const active = (href) =>
    href === home ? path === home : path === href || path.startsWith(`${href}/`) || (BELONGS[href] || []).some((p) => path.startsWith(p));

  return (
    <nav className="adm-nav" aria-label="Meniu">
      {items.map(([href, label, icon]) => (
        <Link key={href} href={href} className="adm-nav__item" aria-current={active(href) ? 'page' : undefined}>
          <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
            <path d={ICONS[icon]} />
          </svg>
          <span>{label}</span>
        </Link>
      ))}
    </nav>
  );
}
