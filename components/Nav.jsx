'use client';

import { useEffect, useState } from 'react';
import { meet } from '@/lib/content';

// Bara de sus. Butonul „Hai să ne cunoaștem” e singurul de pe pagină care duce la formular.
// Dispare când formularul e pe ecran.
// `base`: pe alte pagini decât prima, linkurile duc înapoi la secțiunile de pe prima pagină.
export default function Nav({ base = '' }) {
  const [solid, setSolid] = useState(false);
  const [atForm, setAtForm] = useState(false);

  useEffect(() => {
    const on = () => setSolid(window.scrollY > 40);
    on();
    window.addEventListener('scroll', on, { passive: true });
    return () => window.removeEventListener('scroll', on);
  }, []);

  useEffect(() => {
    const el = document.getElementById('cunoastem');
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setAtForm(e.isIntersecting), { threshold: 0.2 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <nav className={`nav${solid ? ' nav--solid' : ''}`} aria-label="Principal">
      <a href={base ? '/' : '#top'} className="nav__logo">
        Sound Masters
      </a>
      <ul className="nav__links">
        <li>
          <a href={`${base}#ce-facem`}>Ce facem</a>
        </li>
        <li>
          <a href={`${base}#echipa`}>Echipa</a>
        </li>
        <li>
          <a href={`${base}#intrebari`}>Întrebări</a>
        </li>
      </ul>
      <a href={`${base}#cunoastem`} className={`btn btn--small nav__cta${atForm ? ' is-hidden' : ''}`} aria-hidden={atForm || undefined} tabIndex={atForm ? -1 : undefined}>
        {meet.cta}
      </a>
    </nav>
  );
}
