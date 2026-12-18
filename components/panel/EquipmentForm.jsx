'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

// Adaugă sau schimbă un echipament. Prețul de achiziție îl pune boss-ul, din Setări.
export default function EquipmentForm({ item, categories, startOpen = false }) {
  const router = useRouter();
  const editing = Boolean(item);
  const [open, setOpen] = useState(startOpen);
  const [state, setState] = useState({ busy: false, error: '', ok: '' });

  async function onSubmit(e) {
    e.preventDefault();
    setState({ busy: true, error: '', ok: '' });
    const form = e.currentTarget;
    const data = Object.fromEntries(new FormData(form));
    if (editing) data.active = data.active === 'on';
    const res = await fetch(editing ? `/api/team/equipment/${item.id}` : '/api/team/equipment', {
      method: editing ? 'PATCH' : 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    const j = await res.json().catch(() => ({}));
    if (!res.ok) return setState({ busy: false, error: j.error || 'Nu s-a putut salva.', ok: '' });
    if (!editing) {
      form.reset();
      setState({ busy: false, error: '', ok: `Am adăugat ${data.name}.` });
    } else setState({ busy: false, error: '', ok: 'Salvat.' });
    router.refresh();
  }

  if (!open) {
    return (
      <div className="adm-row">
        <button type="button" className="btn btn--small" onClick={() => setOpen(true)}>
          {editing ? 'Schimbă datele' : '+ Adaugă echipament'}
        </button>
        {state.ok && <span className="adm-ok adm-small">{state.ok}</span>}
      </div>
    );
  }

  return (
    <form className="adm-card adm-section" onSubmit={onSubmit}>
      <h2 className="adm-h2">{editing ? 'Datele echipamentului' : 'Echipament nou'}</h2>
      <div className="adm-grid">
        <label className="field field--wide">
          <span>Nume</span>
          <input name="name" required maxLength={120} defaultValue={item?.name} placeholder="ex. Moving head Beam 230" />
        </label>
        <label className="field">
          <span>Categorie</span>
          <select name="category" defaultValue={item?.category || 'sunet'}>
            {categories.map(([k, l]) => (
              <option key={k} value={k}>
                {l}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>Câte bucăți aveți</span>
          <input name="qty" type="number" min={0} max={10000} inputMode="numeric" required defaultValue={item?.qty ?? 1} />
        </label>
        <label className="field">
          <span>Unde stă</span>
          <input name="location" maxLength={120} defaultValue={item?.location} placeholder="ex. Raft 2, cutia roșie" />
        </label>
        <label className="field">
          <span>Serie</span>
          <input name="serial" maxLength={120} defaultValue={item?.serial} />
        </label>
        <label className="field field--wide">
          <span>Observații</span>
          <textarea name="notes" rows={2} maxLength={2000} defaultValue={item?.notes} />
        </label>
        {editing && (
          <label className="adm-check field--wide">
            <input type="checkbox" name="active" defaultChecked={item.active} />
            În folosință. Debifează ca să nu mai apară la încărcare.
          </label>
        )}
      </div>
      <div className="adm-row">
        <button className="btn btn--small" type="submit" disabled={state.busy}>
          {state.busy ? 'Se salvează…' : editing ? 'Salvează' : 'Adaugă'}
        </button>
        <button type="button" className="adm-link" onClick={() => setOpen(false)}>
          Închide
        </button>
        {state.error && <span className="adm-error adm-small">{state.error}</span>}
        {state.ok && <span className="adm-ok adm-small">{state.ok}</span>}
      </div>
    </form>
  );
}
