import Link from 'next/link';
import { fmtDayShort } from '@/lib/dates';
import { answeredCount } from '@/lib/questionnaire';
import { filledMoments } from '@/lib/plan';

// Un rând de eveniment în listă: data, titlul, orele, locul, cine merge și dacă e planificarea completată.
// `base`: /echipa/evenimente. La boss, evenimentul vine cu `href` spre fișa clientului.
export default function EventRow({ e, names, today, base }) {
  const hours = [e.startTime, e.endTime].filter(Boolean).join(' - ');
  const crew = e.crew.map((s) => names[s] || s).join(', ');
  const past = e.date && e.date < today;
  const filled = answeredCount(e.answers) + filledMoments(e.plan) > 0;
  return (
    <li className={`adm-ev adm-ev--${e.status}${past ? ' adm-ev--past' : ''}`}>
      <Link href={e.href || `${base}/${e.id}`} className="adm-ev__link">
        <span className="adm-ev__date">{fmtDayShort(e.date)}</span>
        <span className="adm-ev__body">
          <strong>{e.title}</strong>
          <span className="adm-muted adm-small">{[hours, e.location, crew || 'fără echipă'].filter(Boolean).join(' · ')}</span>
          <span className="adm-tags">
            {e.status !== 'programat' ? (
              <span className={`adm-tag${e.status === 'anulat' ? ' adm-tag--off' : ''}`}>{e.status}</span>
            ) : (
              <span className={`adm-tag${filled ? ' adm-tag--ok' : ''}`}>{filled ? 'planificare completată' : 'fără planificare'}</span>
            )}
          </span>
        </span>
      </Link>
    </li>
  );
}
