import Link from 'next/link';
import { mapsLink } from '@/lib/maps';
import { fmtDayShort } from '@/lib/dates';

// Rândul unui eveniment: ora mare în stânga, titlul, locația pe care apeși ca să pornești navigația, DJ-ul și formularul clientului.
// `right`: statusul (de ales în Listă, doar de citit pe Acasă).
export default function EventLine({ e, names, right, withDay = true }) {
  const crew = e.crew.map((s) => names[s] || s).join(', ');
  return (
    <li className={`adm-ev${e.past || e.status === 'terminat' ? ' is-past' : ''}${e.status === 'anulat' ? ' is-off' : ''}`}>
      <div className="adm-ev__when">
        <strong>{e.startTime || '--:--'}</strong>
        {withDay && <span>{e.date ? fmtDayShort(e.date) : 'fără dată'}</span>}
      </div>
      <div className="adm-ev__what">
        <Link href={e.href} className="adm-ev__title">
          {e.title}
        </Link>
        {e.location && (
          <a className="adm-ev__loc" href={mapsLink(e.location, e.address)} target="_blank" rel="noopener noreferrer" title="Deschide în Google Maps">
            {e.location}
          </a>
        )}
        <div className="adm-ev__meta">
          {crew && <span>{crew}</span>}
          {e.formDone && (
            <Link href={`${e.href}?tab=planificare`} className="adm-ev__form">
              Formular completat
            </Link>
          )}
          {e.missing.length > 0 && <span className="adm-warn">Lipsește {e.missing.join(', ')}</span>}
        </div>
      </div>
      <div className="adm-ev__right">{right}</div>
    </li>
  );
}
