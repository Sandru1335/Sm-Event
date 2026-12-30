'use client';

// Vederea Listă: evenimentele anului în ordine, pe luni. Ce a trecut stă strâns sus, ca să pornești cu ce urmează.
import { useState } from 'react';
import { EVENT_STATUSES, EVENT_STATUS_LABEL } from '@/lib/status';
import SearchBox from '../SearchBox';
import EventLine from '../EventLine';
import EventStatusPicker from '../EventStatusPicker';

const FILTERS = [...EVENT_STATUSES.slice(0, 3), 'incomplet', ...EVENT_STATUSES.slice(3)];
const monthName = (d) => new Intl.DateTimeFormat('ro-RO', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${d.slice(0, 7)}-15T12:00:00Z`));

export default function ListView({ list, rows, names, boss, onNew, year, onNext }) {
  const [status, setStatus] = useState(list.status);
  // Anulatele se văd doar la filtrul lor (sau când cauți).
  const has = (r, k) => (k === '' ? list.q || r.status !== 'anulat' : k === 'confirmat' ? r.status === 'confirmat' : r.shown === k);
  const shown = rows.filter((r) => has(r, status));
  const count = (k) => rows.filter((r) => has(r, k)).length;

  function pick(k) {
    setStatus(k);
    const p = new URLSearchParams(window.location.search);
    if (k) p.set('status', k);
    else p.delete('status');
    p.set('vedere', 'lista');
    window.history.replaceState(null, '', `?${p}`);
  }

  const line = (r) => (
    <EventLine
      key={r.id}
      e={r}
      names={names}
      right={<EventStatusPicker eventId={r.id} title={r.title} status={r.status} missing={r.missing} offer={r.offer} contract={r.contract} boss={boss} compact />}
    />
  );
  const byMonth = (items) => {
    const out = [];
    for (const r of items) {
      const label = r.date ? monthName(r.date) : 'Fără dată';
      if (out.at(-1)?.label !== label) out.push({ label, items: [] });
      out.at(-1).items.push(r);
    }
    return out.map((g) => (
      <section key={g.label} className="adm-evgroup">
        <h2>{g.label}</h2>
        <ul>{g.items.map(line)}</ul>
      </section>
    ));
  };
  const ahead = shown.filter((r) => !r.past);
  const past = shown.filter((r) => r.past);
  const folded = past.length > 0 && ahead.length > 0 && !list.q;

  return (
    <div className="sch-list">
      <div className="adm-filters">
        <div className="adm-tabs" role="group" aria-label="Status">
          {['', ...FILTERS].map((k) => (
            <button key={k || 'toate'} type="button" className="chip" aria-pressed={status === k} onClick={() => pick(k)}>
              {k ? EVENT_STATUS_LABEL[k] : 'Toate'}
              <span className="chip__n">{count(k)}</span>
            </button>
          ))}
        </div>
        <SearchBox value={list.q} label="Caută după titlu, nume sau telefon" />
      </div>
      {shown.length === 0 ? (
        <p className="adm-card adm-muted">
          {list.q ? `Nimic pentru „${list.q}”.` : status ? 'Niciun eveniment cu statusul ăsta.' : 'Niciun eveniment în anul ăsta.'}{' '}
          {!list.q && !status && (
            <button type="button" className="adm-link" onClick={onNew}>
              Adaugă unul
            </button>
          )}
        </p>
      ) : (
        <>
          {folded ? (
            <details className="adm-more">
              <summary>Au trecut ({past.length})</summary>
              {byMonth(past)}
            </details>
          ) : (
            byMonth(past)
          )}
          {byMonth(ahead)}
        </>
      )}
      {!list.q && (
        <button type="button" className="btn btn--small btn--ghost sch-list__next" onClick={onNext}>
          Evenimentele din {Number(year) + 1}
        </button>
      )}
    </div>
  );
}
