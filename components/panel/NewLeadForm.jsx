'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

// Client adăugat de mână (a sunat, a scris pe WhatsApp, a venit prin recomandare). Se deschide direct fișa lui.
export default function NewLeadForm() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [state, setState] = useState({ busy: false, error: '' });

  async function onSubmit(e) {
    e.preventDefault();
    const form = e.currentTarget;
    setState({ busy: true, error: '' });
    const res = await fetch('/api/boss/leads', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(Object.fromEntries(new FormData(form))) });
    const j = await res.json().catch(() => ({}));
    if (!res.ok) return setState({ busy: false, error: j.error || 'Nu s-a putut salva.' });
    router.push(`/boss/clienti/${j.id}`);
  }

  if (!open)
    return (
      <p className="adm-row">
        <button type="button" className="btn btn--small btn--ghost" onClick={() => setOpen(true)}>
          + Client nou
        </button>
      </p>
    );

  return (
    <form className="adm-card adm-newlead" onSubmit={onSubmit}>
      <h2 className="adm-h2">Client nou</h2>
      <div className="adm-grid">
        <label className="field">
          <span>Nume</span>
          <input name="name" required maxLength={80} autoFocus />
        </label>
        <label className="field">
          <span>Telefon</span>
          <input name="phone" type="tel" required maxLength={30} />
        </label>
        <label className="field">
          <span>Data evenimentului</span>
          <input name="date" type="date" />
        </label>
        <label className="field">
          <span>Ce eveniment e</span>
          <input name="type" maxLength={60} placeholder="ex. nuntă, botez, lansare de carte" />
        </label>
        <label className="field">
          <span>Când îl suni</span>
          <input name="contactWhen" maxLength={120} placeholder="ex. după ora 17" />
        </label>

        <label className="field">
          <span>De unde</span>
          <select name="source" defaultValue="telefon">
            <option value="telefon">Telefon</option>
            <option value="whatsapp">WhatsApp</option>
            <option value="instagram">Instagram</option>
            <option value="recomandare">Recomandare</option>
            <option value="altul">Altceva</option>
          </select>
        </label>
        <label className="field field--wide">
          <span>Detalii</span>
          <textarea name="message" rows={2} maxLength={2000} />
        </label>
      </div>
      <div className="adm-row adm-row--end">
        {state.error && <p className="adm-error">{state.error}</p>}
        <button type="button" className="adm-link" onClick={() => setOpen(false)}>
          Renunță
        </button>
        <button className="btn" type="submit" disabled={state.busy}>
          Adaugă
        </button>
      </div>
    </form>
  );
}
