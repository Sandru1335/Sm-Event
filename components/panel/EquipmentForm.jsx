'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import HeadForm from './HeadForm';
import FormFoot from './FormFoot';

// Capul Depozitului, cu „+ Echipament”.
export function WarehouseHead({ categories }) {
  return <HeadForm title="Depozit" button="+ Echipament" formTitle="Echipament nou" form={(close) => <EquipmentForm categories={categories} onCancel={close} />} />;
}

// Adaugă sau schimbă un echipament. Prețul de achiziție îl pune boss-ul, din Setări.
export default function EquipmentForm({ item, categories, onCancel }) {
  const router = useRouter();
  const editing = Boolean(item);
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
    if (!editing) form.reset();
    setState({ busy: false, error: '', ok: editing ? 'Salvat.' : `Am adăugat ${data.name}.` });
    router.refresh();
  }

  return (
    <form onSubmit={onSubmit}>
      <div className="adm-fields">
        <label className="field field--2">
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
        <label className="field field--all">
          <span>Observații</span>
          <textarea name="notes" rows={2} maxLength={2000} defaultValue={item?.notes} />
        </label>
      </div>
      <FormFoot
        state={state}
        left={
          editing ? (
            <label className="adm-check">
              <input type="checkbox" name="active" defaultChecked={item.active} />
              În folosință (debifat, nu mai apare la încărcare)
            </label>
          ) : (
            <button type="button" className="adm-link" onClick={onCancel}>
              Renunță
            </button>
          )
        }
      >
        <button className="btn btn--small" type="submit" disabled={state.busy}>
          {state.busy ? 'Se salvează…' : 'Salvează'}
        </button>
      </FormFoot>
    </form>
  );
}
