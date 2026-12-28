'use client';

// Vederea Listă (src/features/scheduling/AppointmentsList.tsx la clinică): căutare, filtru pe stare,
// tabel pe calculator și carduri pe telefon. Aici, următoarele 90 de zile.

import { useMemo, useState } from 'react';
import { fmtDayLong } from '@/lib/calendar';
import { dayOf, hm } from './model';
import { lookFor } from './colors';

const FILTERS = [
  ['toate', 'Toate'],
  ['confirmat', 'Confirmate'],
  ['neconfirmat', 'Neconfirmate'],
  ['terminat', 'Terminate'],
  ['anulat', 'Anulate'],
];

export default function EventsList({ items, names, colorOf, now, onSelect, withMeetings }) {
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('toate');

  const filtered = useMemo(() => {
    let list = [...items];
    if (status !== 'toate') list = list.filter((it) => !it.meeting && it.status === status);
    const q = search.trim().toLowerCase();
    if (q) {
      list = list.filter((it) => {
        const e = it.event || {};
        const who = (e.crew || []).map((s) => names[s] || '').join(' ');
        return [it.title, e.clientName, e.location, e.type, who].join(' ').toLowerCase().includes(q);
      });
    }
    return list.sort((a, b) => a.start - b.start);
  }, [items, status, search, names]);

  const crewOf = (it) => (it.meeting ? 'boss' : it.event.crew.length ? it.event.crew.map((s) => names[s] || s).join(', ') : 'fără echipă');
  const when = (it) => (it.allDay ? 'toată ziua' : `${hm(it.start)} - ${hm(it.end)}`);

  return (
    <div className="sch-listview">
      <div className="sch-listview__tools">
        <label className="field sch-search">
          <span>Caută (titlu, client, locație, om)</span>
          <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} />
        </label>
        <div className="sch-chips" role="group" aria-label="Starea">
          {FILTERS.map(([id, label]) => (
            <button key={id} type="button" className="sch-pill" aria-pressed={status === id} onClick={() => setStatus(id)}>
              {label}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <p className="adm-muted sch-empty">{search || status !== 'toate' ? 'Nimic nu se potrivește.' : 'Nimic în următoarele 90 de zile.'}</p>
      ) : (
        <>
          <div className="sch-cards">
            {filtered.map((it) => {
              const look = lookFor(it, now);
              return (
                <button key={it.id} type="button" className="sch-cardrow" style={{ '--c': colorOf(it) }} onClick={(e) => onSelect(it, e)}>
                  <span className="sch-cardrow__time">
                    <b>{it.allDay ? '·' : hm(it.start)}</b>
                    <small>{dayOf(it.start).slice(8)}.{dayOf(it.start).slice(5, 7)}</small>
                  </span>
                  <span className="sch-cardrow__main">
                    <strong>{it.title}</strong>
                    <small>{[it.event?.location, crewOf(it)].filter(Boolean).join(' · ')}</small>
                    <span className="sch-status" style={{ '--s': look.accent }}>
                      {look.label}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
          <table className="sch-table">
            <thead>
              <tr>
                <th>Ziua</th>
                <th>Ora</th>
                <th>Eveniment</th>
                <th>Echipa</th>
                <th>Starea</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((it) => {
                const look = lookFor(it, now);
                return (
                  <tr key={it.id} onClick={(e) => onSelect(it, e)} tabIndex={0} onKeyDown={(e) => e.key === 'Enter' && onSelect(it, e)}>
                    <td className="sch-table__day">{fmtDayLong(dayOf(it.start))}</td>
                    <td className="sch-table__time">{when(it)}</td>
                    <td>
                      <span className="sch-table__title">
                        <span className="sch-dot" style={{ background: colorOf(it) }} />
                        <strong>{it.title}</strong>
                      </span>
                      {(it.event?.location || it.event?.clientName) && <small className="adm-muted">{[it.event.location, it.event.clientName].filter(Boolean).join(' · ')}</small>}
                    </td>
                    <td>{crewOf(it)}</td>
                    <td>
                      <span className="sch-status" style={{ '--s': look.accent }}>
                        {look.label}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </>
      )}
      {withMeetings && <p className="adm-muted adm-small sch-empty">Întâlnirile cu clienții apar și ele aici, cu starea „Întâlnire cu clientul”.</p>}
    </div>
  );
}
