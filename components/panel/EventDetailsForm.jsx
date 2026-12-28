'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import CrewPicker from './CrewPicker';
import LocationInput from './LocationInput';
import { checkPhone } from '@/lib/phone';

const pad = (n) => String(n).padStart(2, '0');
// Orele din 30 în 30, de la 08:00 până a doua zi la 07:30. Ora veche care nu cade fix rămâne în listă.
const SLOTS = Array.from({ length: 48 }, (_, i) => {
  const m = (8 * 60 + i * 30) % 1440;
  return `${pad(Math.floor(m / 60))}:${pad(m % 60)}`;
});
function TimeSelect({ name, value, empty }) {
  const list = value && !SLOTS.includes(value) ? [value, ...SLOTS] : SLOTS;
  return (
    <select name={name} className="adm-time" defaultValue={value}>
      <option value="">{empty}</option>
      {list.map((t) => (
        <option key={t} value={t}>
          {t}
        </option>
      ))}
    </select>
  );
}

// Detaliile evenimentului, doar pentru boss: titlul, data, orele, locul, contactul, cine merge, instrucțiunile.
// Un singur loc pentru ele: se copiază singure pe contract și pe partea clientului. Statusul e lângă, pe fișă.
export default function EventDetailsForm({ event, members, hasContract, schedule }) {
  const router = useRouter();
  const [crew, setCrew] = useState(event.crew);
  const [date, setDate] = useState(event.date);
  const [state, setState] = useState({ busy: false, error: '', ok: '' });

  async function onSubmit(e) {
    e.preventDefault();
    setState({ busy: true, error: '', ok: '' });
    const data = Object.fromEntries(new FormData(e.currentTarget));
    const p = checkPhone(data.clientPhone);
    if (p.error) return setState({ busy: false, error: p.error, ok: '' });
    data.clientPhone = p.phone;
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
          <span>Ce eveniment e și al cui</span>
          <input name="title" required maxLength={120} defaultValue={event.title} />
        </label>
        <label className="field">
          <span>Data</span>
          <input name="date" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          {hasContract && <em className="adm-muted adm-small">Se schimbă și pe contract.</em>}
        </label>
        <label className="field">
          <span>Echipa ajunge la</span>
          <TimeSelect name="arriveTime" value={event.arriveTime} empty="nestabilit" />
        </label>
        <label className="field">
          <span>Începe la</span>
          <TimeSelect name="startTime" value={event.startTime} empty="toată ziua" />
        </label>
        <label className="field">
          <span>Se termină la</span>
          <TimeSelect name="endTime" value={event.endTime} empty="nu știu încă" />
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
          <span>Persoana de contact</span>
          <input name="clientName" maxLength={80} defaultValue={event.clientName} />
        </label>
        <label className="field">
          <span>Telefon</span>
          <input name="clientPhone" type="tel" inputMode="tel" maxLength={30} defaultValue={event.clientPhone} placeholder="0722 123 456" />
        </label>
        <label className="field">
          <span>Email</span>
          <input name="clientEmail" type="email" maxLength={120} defaultValue={event.clientEmail} />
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
