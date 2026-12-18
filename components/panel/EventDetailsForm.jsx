'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import CrewPicker from './CrewPicker';
import LocationInput from './LocationInput';

const STATUS = [
  ['programat', 'Programat'],
  ['terminat', 'Terminat'],
  ['anulat', 'Anulat'],
];

// Detaliile evenimentului, doar pentru boss: data, orele, locul, clientul, cine merge, instrucțiunile. Data se schimbă și pe contract.
export default function EventDetailsForm({ event, members, hasContract, schedule }) {
  const router = useRouter();
  const [crew, setCrew] = useState(event.crew);
  const [date, setDate] = useState(event.date);
  const [state, setState] = useState({ busy: false, error: '', ok: '' });

  async function onSubmit(e) {
    e.preventDefault();
    setState({ busy: true, error: '', ok: '' });
    const data = Object.fromEntries(new FormData(e.currentTarget));
    const res = await fetch(`/api/boss/events/${event.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...data, crew }),
    });
    const j = await res.json().catch(() => ({}));
    if (!res.ok) return setState({ busy: false, error: j.error || 'Nu s-a putut salva.', ok: '' });
    setState({ busy: false, error: '', ok: 'Salvat.' });
    router.refresh();
  }


  return (
    <form className="adm-card adm-section" onSubmit={onSubmit}>
      <h2 className="adm-h2">Detalii</h2>
      <div className="adm-grid">
        <label className="field field--wide">
          <span>Titlu</span>
          <input name="title" required maxLength={120} defaultValue={event.title} />
        </label>
        <label className="field">
          <span>Data</span>
          <input name="date" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          {hasContract && <em className="adm-muted adm-small">Se schimbă și pe contract.</em>}
        </label>
        <label className="field">
          <span>Ce eveniment e</span>
          <input name="type" maxLength={60} placeholder="ex. nuntă, botez, lansare de carte" defaultValue={event.type} />
        </label>
        <label className="field">
          <span>Echipa ajunge la</span>
          <input name="arriveTime" type="time" defaultValue={event.arriveTime} />
        </label>
        <label className="field">
          <span>Muzica începe la</span>
          <input name="startTime" type="time" defaultValue={event.startTime} />
        </label>
        <label className="field">
          <span>Se termină la</span>
          <input name="endTime" type="time" defaultValue={event.endTime} />
        </label>
        <label className="field">
          <span>Invitați</span>
          <input name="guests" type="number" min={1} max={100000} inputMode="numeric" defaultValue={event.guests ?? ''} />
        </label>
        <LocationInput defaultValue={event.location} fillAddress="address" />
        <label className="field">
          <span>Adresă</span>
          <input name="address" maxLength={200} defaultValue={event.address} />
        </label>
        <label className="field">
          <span>Client</span>
          <input name="clientName" maxLength={80} defaultValue={event.clientName} />
        </label>
        <label className="field">
          <span>Telefon client</span>
          <input name="clientPhone" type="tel" maxLength={30} defaultValue={event.clientPhone} />
        </label>
        <label className="field">
          <span>Email client</span>
          <input name="clientEmail" type="email" maxLength={120} defaultValue={event.clientEmail} />
        </label>
        <label className="field">
          <span>Stare</span>
          <select name="status" defaultValue={event.status}>
            {STATUS.map(([k, l]) => (
              <option key={k} value={k}>
                {l}
              </option>
            ))}
          </select>
        </label>
        <div className="field--wide">
          <CrewPicker
            members={members}
            crew={crew}
            onChange={setCrew}
            disabled={state.busy}
            schedule={schedule}
            date={date}
            eventId={event.id}
          />
        </div>
        <label className="field field--wide">
          <span>Instrucțiuni pentru echipă (le văd toți și apar pe fișă)</span>
          <textarea name="brief" rows={4} maxLength={3000} defaultValue={event.brief} placeholder="ex. Intrarea pentru marfă e prin spate. Ținută: cămașă neagră." />
        </label>
      </div>
      <div className="adm-row">
        <button className="btn btn--small" type="submit" disabled={state.busy}>
          {state.busy ? 'Se salvează…' : 'Salvează'}
        </button>
        {state.error && <span className="adm-error adm-small">{state.error}</span>}
        {state.ok && <span className="adm-ok adm-small">{state.ok}</span>}
      </div>
    </form>
  );
}
