'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import CrewPicker from './CrewPicker';
import LocationInput from './LocationInput';

// Eveniment fără ofertă (doar boss-ul): o colaborare, un festival, o seară în club. Primește și fișa lui de client.
// Se deschide din calendar (butonul „+ Eveniment”, un clic pe o zi sau pe o oră, tasta N), într-o fereastră mică.
// Cât timp e deschisă, calendarul desenează blocul nou (onDraft) și îl mută după ce schimbi data, ora sau echipa.
// Salvat, rămâi în calendar (onCreated); altfel mergi la fișa clientului.
export default function NewEventForm({ members, defaultDate, defaultStartTime = '', defaultEndTime = '', defaultCrew = [], schedule, onCancel, onDraft, onCreated }) {
  const router = useRouter();
  const [crew, setCrew] = useState(defaultCrew);
  const [date, setDate] = useState(defaultDate || '');
  const [startTime, setStartTime] = useState(defaultStartTime);
  const [endTime, setEndTime] = useState(defaultEndTime);
  const [title, setTitle] = useState('');
  useEffect(() => {
    onDraft?.({ date, startTime, endTime, crew, title });
  }, [date, startTime, endTime, crew, title, onDraft]);
  const [state, setState] = useState({ busy: false, error: '' });

  async function onSubmit(e) {
    e.preventDefault();
    setState({ busy: true, error: '' });
    const data = Object.fromEntries(new FormData(e.currentTarget));
    const res = await fetch('/api/boss/events', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...data, crew }),
    });
    const j = await res.json().catch(() => ({}));
    if (!res.ok) return setState({ busy: false, error: j.error || 'Nu s-a putut salva.' });
    if (onCreated) return onCreated(j);
    router.push(`/boss/clienti/${j.leadId}?tab=eveniment`);
  }

  return (
    <form className="adm-newev" onSubmit={onSubmit}>
      <p className="adm-muted adm-small adm-lead">Pentru o colaborare, un festival sau o seară în club. Evenimentele cu contract apar singure când clientul acceptă oferta.</p>
      <div className="adm-grid">
        <label className="field field--wide">
          <span>Titlu</span>
          <input name="title" required maxLength={120} placeholder="ex. Revelion Club Fratelli" value={title} onChange={(e) => setTitle(e.target.value)} autoFocus />
        </label>
        <label className="field">
          <span>Data</span>
          <input name="date" type="date" required value={date} onChange={(e) => setDate(e.target.value)} />
        </label>
        <label className="field">
          <span>Ce eveniment e</span>
          <input name="type" maxLength={60} placeholder="ex. nuntă, botez, lansare de carte" />
        </label>
        <LocationInput fillAddress="address" />
        <input type="hidden" name="address" />
        <label className="field">
          <span>Persoana de contact</span>
          <input name="clientName" maxLength={80} />
        </label>
        <label className="field">
          <span>Telefon contact</span>
          <input name="clientPhone" type="tel" maxLength={30} />
        </label>
        <label className="field">
          <span>Începe la</span>
          <input name="startTime" type="time" value={startTime} onChange={(e) => setStartTime(e.target.value)} />
        </label>
        <label className="field">
          <span>Se termină la</span>
          <input name="endTime" type="time" value={endTime} onChange={(e) => setEndTime(e.target.value)} />
        </label>
        <div className="field--wide">
          <CrewPicker
            members={members}
            crew={crew}
            onChange={setCrew}
            disabled={state.busy}
            schedule={schedule}
            date={date}
          />
        </div>
      </div>
      <div className="adm-row">
        <button className="btn btn--small" type="submit" disabled={state.busy}>
          {state.busy ? 'Se salvează…' : 'Adaugă evenimentul'}
        </button>
        <button type="button" className="adm-link" onClick={onCancel}>
          Renunță
        </button>
        {state.error && <span className="adm-error adm-small">{state.error}</span>}
      </div>
    </form>
  );
}
