'use client';

import Icon from '@/components/Icon';

// Pe cine arată calendarul (src/features/scheduling/DoctorFilter.tsx la clinică). null = toți.
// Fiecare chip pornește sau oprește un om, ca bifele din Google Calendar.

export default function PeopleFilter({ columns, selected, onChange, myId, offIds }) {
  const allIds = columns.map((c) => c.id);
  const isOn = (id) => selected === null || selected.includes(id);
  const allOn = selected === null || allIds.every((id) => selected.includes(id));
  const onlyMe = Boolean(myId) && selected?.length === 1 && selected[0] === myId;

  function toggle(id) {
    const current = selected ?? allIds;
    const next = current.includes(id) ? current.filter((x) => x !== id) : [...current, id];
    if (next.length === 0) return;
    onChange(allIds.every((x) => next.includes(x)) ? null : next);
  }

  return (
    <div className="sch-people" role="group" aria-label="Oamenii din calendar">
      <button type="button" className="sch-pill" aria-pressed={allOn} onClick={() => onChange(null)}>
        Toți
      </button>
      {myId && allIds.includes(myId) && (
        <button type="button" className="sch-pill" aria-pressed={onlyMe} onClick={() => onChange([myId])}>
          Doar eu
        </button>
      )}
      <span className="sch-sep" aria-hidden="true" />
      {columns.map((c) => {
        const on = isOn(c.id);
        const off = offIds?.has(c.id);
        return (
          <button
            key={c.id}
            type="button"
            className={`sch-pill sch-pill--person${on ? '' : ' is-off'}`}
            aria-pressed={on}
            onClick={() => toggle(c.id)}
            title={off ? `${c.name} · nu poate în ziua asta` : c.name}
          >
            <span className="sch-check" style={{ background: on ? c.color : 'transparent', boxShadow: `inset 0 0 0 2px ${c.color}` }} aria-hidden="true">
              {on && <Icon name="check" size={11} />}
            </span>
            <span className={off ? 'is-leave' : undefined}>{c.name}</span>
            {off && <span className="sch-pill__leave">nu poate</span>}
          </button>
        );
      })}
    </div>
  );
}
