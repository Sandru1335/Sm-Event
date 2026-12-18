'use client';

import { busyOn } from '@/lib/crew';

// Cine merge la eveniment. Lângă cine e prins în ziua aleasă apare de ce.
export default function CrewPicker({ members, crew, onChange, disabled, schedule, date, eventId = null }) {
  const busy = busyOn(schedule, date, eventId);
  const toggle = (m) => onChange(crew.includes(m.slug) ? crew.filter((s) => s !== m.slug) : [...crew, m.slug]);
  const warnings = crew.map((s) => members.find((m) => m.slug === s)).filter((m) => m && busy[m.slug]);

  return (
    <fieldset className="adm-crew">
      <legend>Cine merge</legend>
      <div className="adm-tabs">
        {members.map((m) => (
          <button
            key={m.slug}
            type="button"
            className={`chip${busy[m.slug] ? ' chip--busy' : ''}`}
            aria-pressed={crew.includes(m.slug)}
            disabled={disabled}
            onClick={() => toggle(m)}
            title={busy[m.slug] || undefined}
          >
            {m.name}
            {busy[m.slug] && <span className="adm-busy" aria-label={busy[m.slug]} />}
          </button>
        ))}
      </div>
      {warnings.length > 0 && (
        <ul className="adm-warn adm-small" role="status">
          {warnings.map((m) => (
            <li key={m.slug}>
              {m.name} {busy[m.slug]}.
            </li>
          ))}
        </ul>
      )}
      {!date && <p className="adm-muted adm-small">Pune data ca să vezi cine e liber.</p>}
    </fieldset>
  );
}
