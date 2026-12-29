'use client';

import Icon from '@/components/Icon';
import { useState } from 'react';
import Link from 'next/link';

// Capul unei pagini cu listă: în dreapta butonul de adăugat, iar formularul se deschide sub titlu.
// `form(close)` întoarce formularul.
export default function HeadForm({ back, title, button, formTitle, startOpen = false, extra, form }) {
  const [open, setOpen] = useState(startOpen);
  return (
    <>
      <header className="adm-phead">
        <div className="adm-phead__l">
          {back && (
            <Link href={back.href} className="adm-back" aria-label={`Înapoi la ${back.label}`} title={back.label}>
              <Icon name="back" size={20} />
            </Link>
          )}
          <h1 className="adm-title">{title}</h1>
        </div>
        <div className="adm-phead__r">
          {extra}
          {!open && (
            <button type="button" className="btn btn--small" onClick={() => setOpen(true)}>
              {button}
            </button>
          )}
        </div>
      </header>
      {open && (
        <section className="adm-card adm-headform">
          <h2 className="adm-h2">{formTitle}</h2>
          {form(() => setOpen(false))}
        </section>
      )}
    </>
  );
}
