'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import LocationInput from './LocationInput';

// Datele clientului și ce ne-a spus. Se salvează cu un singur buton.
export default function ClientDetails({ lead, djs }) {
  const router = useRouter();
  const [state, setState] = useState({ busy: false, error: '', ok: '' });

  async function onSubmit(e) {
    e.preventDefault();
    setState({ busy: true, error: '', ok: '' });
    const data = Object.fromEntries(new FormData(e.currentTarget));
    const res = await fetch(`/api/boss/leads/${lead.id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) });
    const j = await res.json().catch(() => ({}));
    if (!res.ok) return setState({ busy: false, error: j.error || 'Nu s-a putut salva.', ok: '' });
    setState({ busy: false, error: '', ok: 'Salvat.' });
    router.refresh();
  }

  return (
    <form className="adm-card adm-section" onSubmit={onSubmit}>
      <h2 className="adm-h2">Date</h2>
      <div className="adm-grid">
        <label className="field">
          <span>Nume</span>
          <input name="name" required maxLength={80} defaultValue={lead.name} />
        </label>
        <label className="field">
          <span>Telefon</span>
          <input name="phone" type="tel" maxLength={30} defaultValue={lead.phone} />
        </label>
        <label className="field">
          <span>Email</span>
          <input name="email" type="email" maxLength={120} defaultValue={lead.email} />
        </label>
        <label className="field">
          <span>Când îl suni</span>
          <input name="contactWhen" maxLength={120} defaultValue={lead.contactWhen} placeholder="ex. după 18:00" />
        </label>
        <label className="field">
          <span>Ce eveniment e</span>
          <input name="type" maxLength={60} placeholder="ex. nuntă, botez, lansare de carte" defaultValue={lead.type} />
        </label>
        <label className="field">
          <span>Data evenimentului</span>
          <input name="date" type="date" defaultValue={lead.date} />
        </label>
        <LocationInput label="Locația" maxLength={120} defaultValue={lead.location} />
        <label className="field">
          <span>Invitați</span>
          <input name="guests" type="number" min={1} defaultValue={lead.guests ?? ''} />
        </label>
        <label className="field">
          <span>DJ propus</span>
          <select name="dj" defaultValue={lead.dj}>
            <option value="">Nehotărât</option>
            {djs.map((d) => (
              <option key={d.slug} value={d.slug}>
                {d.name}
              </option>
            ))}
          </select>
        </label>
        <label className="field field--wide">
          <span>Ce ne-a spus</span>
          <textarea name="message" rows={3} maxLength={2000} defaultValue={lead.message} />
        </label>
      </div>
      <div className="adm-row">
        <button className="btn btn--small" type="submit" disabled={state.busy}>
          Salvează
        </button>
        {state.error && <span className="adm-error adm-small">{state.error}</span>}
        {state.ok && <span className="adm-ok adm-small">{state.ok}</span>}
      </div>
    </form>
  );
}
