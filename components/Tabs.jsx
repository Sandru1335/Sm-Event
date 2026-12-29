'use client';

import { useEffect, useRef } from 'react';
import Link, { useLinkStatus } from 'next/link';
import './Tabs.css';

// Cât se încarcă fila pe care ai apăsat, linia de sub ea pulsează: se vede că ai apăsat.
function Waiting() {
  const { pending } = useLinkStatus();
  return <i className="tabs__wait" data-on={pending || undefined} />;
}

// Filele unei pagini. Pe telefon, dacă nu încap, cea aleasă vine singură pe ecran.
// `items`: [adresa, eticheta, ce se mai scrie când e loc, are ceva de făcut].
export default function Tabs({ label, items, current }) {
  const nav = useRef(null);
  useEffect(() => {
    const on = nav.current?.querySelector('[aria-current]');
    if (on) nav.current.scrollLeft = on.offsetLeft - (nav.current.clientWidth - on.offsetWidth) / 2;
  }, [current]);

  return (
    <nav className="tabs" aria-label={label} ref={nav}>
      {items.map(([href, text, more, todo]) => (
        <Link key={href} href={href} aria-current={href === current ? 'page' : undefined}>
          {text}
          {more && <span className="adm-wide">{more}</span>}
          {todo && <b className="tabs__dot" aria-label="de făcut" />}
          <Waiting />
        </Link>
      ))}
    </nav>
  );
}
