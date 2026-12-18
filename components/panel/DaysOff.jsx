'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { fmtDay } from '@/lib/dates';

// Zilele în care nu poți. Boss-ul le vede când alege cine merge la un eveniment.
export default function DaysOff({ days, today }) {
  const router = useRouter();
  const [from, setFrom] = useState('');
  const [state, setState] = useState({ busy: false, error: '' });

  async function send(url, method, body) {
    setState({ busy: true, error: '' });
    const res = await fetch(url, { method, headers: { 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
    const j = await res.json().catch(() => ({}));
    if (!res.ok) return setState({ busy: false, error: j.error || 'Nu s-a putut salva.' }), false;
    setState({ busy: false, error: '' });
    router.refresh();
    return true;
  }

  async function onSubmit(e) {
    e.preventDefault();
    const form = e.currentTarget;
    const data = Object.fromEntries(new FormData(form));
    if (await send('/api/team/days-off', 'POST', data)) {
      form.reset();
      setFrom('');
    }
  }

  return (
    <section className="adm-card adm-section">
      <h2 className="adm-h2">Zilele în care nu poți</h2>
      <p className="adm-muted adm-lead">Boss-ul le vede când alege cine merge la un eveniment.</p>
      <form className="adm-grid" onSubmit={onSubmit}>
        <label className="field">
          <span>De la</span>
          <input name="from" type="date" min={today} required value={from} onChange={(e) => setFrom(e.target.value)} />
        </label>
        <label className="field">
          <span>Până la (dacă e mai mult de o zi)</span>
          <input name="to" type="date" min={from || today} />
        </label>
        <label className="field field--wide">
          <span>Motiv (opțional, îl vede boss-ul)</span>
          <input name="note" maxLength={80} placeholder="ex. concediu" />
        </label>
        <div className="adm-row field--wide">
          <button className="btn btn--small" type="submit" disabled={state.busy}>
            Adaugă
          </button>
          {state.error && <span className="adm-error adm-small">{state.error}</span>}
        </div>
      </form>
      {days.length > 0 && (
        <ul className="adm-list adm-section">
          {days.map((d) => (
            <li key={d.id}>
              <span>
                {fmtDay(d.day)}
                {d.note && <span className="adm-muted"> · {d.note}</span>}
              </span>
              <button type="button" className="adm-link adm-small" disabled={state.busy} onClick={() => send(`/api/team/days-off/${d.id}`, 'DELETE')}>
                Scoate
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
