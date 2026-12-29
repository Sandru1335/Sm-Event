'use client';

import { useEffect, useState } from 'react';
import { waLink } from '@/lib/whatsapp';
import { fmtDay } from '@/lib/dates';

const TEXT = {
  planificare: (when) => [`Ca să pregătim seara${when}, completează planificarea pe pagina ta:`, 'Durează cam 5 minute. O poți schimba oricând până cu o săptămână înainte.'],
  plati: (when) => [`Pe pagina ta găsești contractul pentru evenimentul${when} și datele pentru avans:`, ''],
};

// Trimite clientului, pe WhatsApp, pagina lui deschisă la fila potrivită (planificare sau plăți).
export default function SendLink({ token, tab, name, phone, date, children, className = 'btn btn--small' }) {
  const [origin, setOrigin] = useState('');
  useEffect(() => setOrigin(window.location.origin), []);
  if (!phone) return null;
  const first = (name || '').split(' ')[0];
  const [before, after] = TEXT[tab](date ? ` din ${fmtDay(date)}` : '');
  const text = [`Bună${first ? `, ${first}` : ''}! ${before}`, `${origin}/client/${token}?tab=${tab}`, after].filter(Boolean).join('\n');
  return (
    <a className={className} href={origin ? waLink(phone, text) : undefined} target="_blank" rel="noopener noreferrer">
      {children}
    </a>
  );
}
