'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import HeadForm from './HeadForm';
import FormFoot from './FormFoot';

// Capul paginii Cheltuieli, cu „+ Cheltuială”.
export function ExpensesHead({ year, categories, today }) {
  return (
    <HeadForm
      back={{ href: `/boss/bani?an=${year}`, label: 'Bani' }}
      title={`Cheltuieli ${year}`}
      button="+ Cheltuială"
      formTitle="Cheltuială nouă"
      form={(close) => <ExpenseForm categories={categories} today={today} onCancel={close} />}
    />
  );
}

// Cheltuială nouă: generală (pagina Cheltuieli) sau a unui eveniment (`eventId`, fila Bani).
export default function ExpenseForm({ categories, today, eventId, onCancel }) {
  const router = useRouter();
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
    router.refresh();
  }

  return (
    <form className="adm-expform" onSubmit={onSubmit}>
      <div className="adm-fields">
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
        <label className="field">
          <span>Ce</span>
          <input name="description" maxLength={300} placeholder="ex. Motorină Vivaro, drum la Arad" />
        </label>
      </div>
      <FormFoot
        state={state}
        left={
          <button type="button" className="adm-link" onClick={onCancel}>
            {state.ok ? 'Închide' : 'Renunță'}
          </button>
        }
      >
        <button className="btn btn--small" type="submit" disabled={state.busy}>
          {state.busy ? 'Se salvează…' : 'Salvează'}
        </button>
      </FormFoot>
    </form>
  );
}
