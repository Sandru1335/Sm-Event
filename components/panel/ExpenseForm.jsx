'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

// Cheltuială nouă: generală (pagina Cheltuieli) sau a unui eveniment (`eventId`, pagina evenimentului).
export default function ExpenseForm({ categories, today, eventId, onSaved, startOpen = false }) {
  const router = useRouter();
  const [open, setOpen] = useState(startOpen);
  const [state, setState] = useState({ busy: false, error: '', ok: '' });

  async function onSubmit(e) {
    e.preventDefault();
    setState({ busy: true, error: '', ok: '' });
    const form = e.currentTarget;
    const data = Object.fromEntries(new FormData(form));
    if (eventId) data.eventId = eventId;
    const res = await fetch('/api/boss/expenses', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    const j = await res.json().catch(() => ({}));
    if (!res.ok) return setState({ busy: false, error: j.error || 'Nu s-a putut salva.', ok: '' });
    form.reset();
    setState({ busy: false, error: '', ok: 'Cheltuiala e trecută.' });
    onSaved?.();
    router.refresh();
  }

  if (!open) {
    return (
      <div className="adm-row">
        <button type="button" className="btn btn--small btn--ghost" onClick={() => setOpen(true)}>
          + Cheltuială
        </button>
        {state.ok && <span className="adm-ok adm-small">{state.ok}</span>}
      </div>
    );
  }

  return (
    <form className="adm-expform" onSubmit={onSubmit}>
      <div className="adm-grid">
        <label className="field">
          <span>Data</span>
          <input name="date" type="date" required defaultValue={today} />
        </label>
        <label className="field">
          <span>Suma (€)</span>
          <input name="amount" inputMode="decimal" required placeholder="ex. 120" />
        </label>
        <label className="field">
          <span>Categorie</span>
          <select name="category" defaultValue={eventId ? 'combustibil' : 'altele'}>
            {categories.map(([k, l]) => (
              <option key={k} value={k}>
                {l}
              </option>
            ))}
          </select>
        </label>
        <label className="field field--wide">
          <span>Ce</span>
          <input name="description" maxLength={300} placeholder="ex. Motorină Vivaro, drum la Arad" />
        </label>
      </div>
      <div className="adm-row">
        <button className="btn btn--small" type="submit" disabled={state.busy}>
          {state.busy ? 'Se salvează…' : 'Adaugă'}
        </button>
        <button type="button" className="adm-link" onClick={() => setOpen(false)}>
          Închide
        </button>
        {state.error && <span className="adm-error adm-small">{state.error}</span>}
      </div>
    </form>
  );
}
