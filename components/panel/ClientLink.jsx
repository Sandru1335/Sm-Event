'use client';

import { useEffect, useState } from 'react';
import { waLink } from '@/lib/whatsapp';
import { fmtDay } from '@/lib/dates';

// Mesajul cu linkul paginii clientului, după etapa la care a ajuns.
function message({ url, name, date, stage, planning }) {
  const first = (name || '').split(' ')[0];
  const hi = `Bună${first ? `, ${first}` : ''}!`;
  const when = date ? ` din ${fmtDay(date)}` : '';
  if (planning) return [`${hi} Ca să pregătim seara${when}, completează planificarea pe pagina ta:`, url, 'Durează cam 5 minute. O poți schimba oricând până în ziua evenimentului.'].join('\n');
  if (stage === 'oferta') return [`${hi} Aici e oferta Sound Masters pentru evenimentul${when}:`, url, 'Dacă îți place, o accepți direct din pagină.'].join('\n');
  if (stage === 'avans') return [`${hi} Pe pagina ta găsești contractul și datele pentru avans:`, url].join('\n');
  return [`${hi} Aici e pagina ta Sound Masters, cu oferta, plățile și planificarea serii${when}:`, url].join('\n');
}

// Linkul paginii clientului: îl trimiți pe WhatsApp, îl copiezi sau îl deschizi ca să vezi ce vede clientul.
// Cu planning, e un singur buton: „Trimite planificarea”.
export default function ClientLink({ token, name, phone, date, stage, planning = false }) {
  const [origin, setOrigin] = useState('');
  const [copied, setCopied] = useState(false);
  useEffect(() => setOrigin(window.location.origin), []);
  const path = `/client/${token}${planning ? '?tab=planificare' : ''}`;
  const text = () => message({ url: `${origin}${path}`, name, date, stage, planning });

  async function copy() {
    try {
      await navigator.clipboard.writeText(text());
      setCopied(true);
    } catch {
      window.prompt('Copiază linkul:', `${origin}${path}`);
    }
  }

  if (planning) {
    return phone ? (
      <a className="btn btn--small" href={origin ? waLink(phone, text()) : undefined} target="_blank" rel="noopener noreferrer">
        Trimite planificarea
      </a>
    ) : null;
  }

  return (
    <section className="adm-card adm-clientlink">
      <h2 className="adm-clientlink__title">Pagina clientului</h2>
      <p className="adm-muted adm-small">Un singur link pentru tot: oferta, contractul, plățile, planificarea și echipa.</p>
      <div className="adm-row adm-row--wrap">
        {phone && (
          <a className="btn btn--small" href={origin ? waLink(phone, text()) : undefined} target="_blank" rel="noopener noreferrer">
            Trimite pe WhatsApp
          </a>
        )}
        <button type="button" className="btn btn--small btn--ghost" onClick={copy}>
          {copied ? 'Copiat' : 'Copiază mesajul'}
        </button>
        <a className="adm-link adm-small" href={path} target="_blank" rel="noopener noreferrer">
          Vezi ce vede clientul
        </a>
      </div>
    </section>
  );
}
