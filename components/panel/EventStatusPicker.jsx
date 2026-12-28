'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

const OPTIONS = [
  ['neconfirmat', 'Neconfirmat'],
  ['confirmat', 'Confirmat'],
  ['terminat', 'Terminat'],
  ['anulat', 'Anulat'],
];

// Statusul evenimentului: neconfirmat (până se confirmă), confirmat, terminat (singur, după dată), anulat. Se salvează pe loc.
// `compact`: o listă mică colorată, pentru rândurile din Evenimente. Altfel trei butoane, pe fișă.
export default function EventStatusPicker({ eventId, status, compact = false }) {
  const router = useRouter();
  const [value, setValue] = useState(status);
  const [state, setState] = useState({ busy: false, error: '' });

  async function change(next) {
    if (next === value) return;
    const before = value;
    setValue(next);
    setState({ busy: true, error: '' });
    const res = await fetch(`/api/boss/events/${eventId}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ status: next }) });
    const j = await res.json().catch(() => ({}));
    if (!res.ok) {
      setValue(before);
      return setState({ busy: false, error: j.error || 'Nu s-a putut salva.' });
    }
    setState({ busy: false, error: '' });
    router.refresh();
  }

  if (compact) {
    return (
      <span className="adm-evstatus">
        <select className={`adm-stselect adm-st adm-st--${value}`} value={value} disabled={state.busy} onChange={(e) => change(e.target.value)} aria-label="Status">
          {OPTIONS.map(([k, l]) => (
            <option key={k} value={k}>
              {l}
            </option>
          ))}
        </select>
        {state.error && <em className="adm-error adm-small"> {state.error}</em>}
      </span>
    );
  }
  return (
    <div className="field">
      <span id={`st-${eventId}`}>Status</span>
      <div className="adm-seg" role="radiogroup" aria-labelledby={`st-${eventId}`}>
        {OPTIONS.map(([k, l]) => (
          <button key={k} type="button" role="radio" aria-checked={value === k} className={`adm-seg__opt adm-seg__opt--${k}`} disabled={state.busy} onClick={() => change(k)}>
            {l}
          </button>
        ))}
      </div>
      {state.error && <em className="adm-error adm-small">{state.error}</em>}
    </div>
  );
}
