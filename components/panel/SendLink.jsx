'use client';

import { useEffect, useState } from 'react';
import { waLink } from '@/lib/whatsapp';
import { firstName, theEvent } from '@/lib/wording';

const TEXT = {
  planificare: (what) => [`Ca să pregătim ${what}, completează planificarea pe pagina ta:`, 'Durează cam 5 minute, iar ce salvezi poți schimba și mai târziu.'],
  plati: (what) => [`Pe pagina ta găsești contractul pentru ${what} și datele de plată:`, ''],
};

// Trimite clientului, pe WhatsApp, pagina lui deschisă la fila potrivită (planificare sau plăți).
export default function SendLink({ token, tab, name, phone, date, children, className = 'btn btn--small' }) {
  const [origin, setOrigin] = useState('');
  useEffect(() => setOrigin(window.location.origin), []);
  if (!phone) return null;
  const first = firstName(name);
  const [before, after] = TEXT[tab](theEvent(date));
  const text = [`Bună${first ? `, ${first}` : ''}! ${before}`, `${origin}/client/${token}?tab=${tab}`, after].filter(Boolean).join('\n');
  return (
    <a className={className} href={origin ? waLink(phone, text) : undefined} target="_blank" rel="noopener noreferrer">
      {children}
    </a>
  );
}
