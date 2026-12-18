'use client';

import { useState } from 'react';
import { fmtEur, toEuro } from '@/lib/money';

// Prețul de achiziție al fiecărui echipament (totalul pentru toate bucățile). De aici se calculează amortizarea.
// Echipamentele le adaugă echipa, în Depozit.
export default function EquipmentPrices({ items: initial }) {
  const [items, setItems] = useState(initial);
  const [state, setState] = useState({ busy: 0, error: '', ok: '' });

  async function save(id, value) {
    setState({ busy: id, error: '', ok: '' });
    const res = await fetch(`/api/boss/equipment/${id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ purchasePrice: value }) });
    const j = await res.json().catch(() => ({}));
    if (!res.ok) return setState({ busy: 0, error: j.error || 'Nu s-a putut salva.', ok: '' });
    setItems((list) => list.map((i) => (i.id === id ? { ...i, purchasePrice: j.purchasePrice } : i)));
    setState({ busy: 0, error: '', ok: 'Salvat.' });
  }

  const total = items.reduce((s, i) => s + i.purchasePrice, 0);

  return (
    <section className="adm-card adm-section">
      <h2 className="adm-h2">Prețurile echipamentului</h2>
      <p className="adm-muted adm-small adm-lead">
        Cât ați dat pe fiecare echipament, pentru toate bucățile. Total: {fmtEur(total)}. Lista o completează echipa în Depozit.
      </p>
      {items.length === 0 ? (
        <p className="adm-muted">Depozitul e gol încă.</p>
      ) : (
        <div className="adm-scroll">
          <table className="adm-fin adm-fin--list adm-prices">
            <thead>
              <tr>
                <th>Echipament</th>
                <th>Buc.</th>
                <th>Preț total (€)</th>
                <th>Amortizat</th>
              </tr>
            </thead>
            <tbody>
              {items.map((i) => (
                <tr key={i.id}>
                  <td>{i.name}</td>
                  <td>{i.qty}</td>
                  <td>
                    <input
                      className="adm-gear__qty adm-pay__amount"
                      defaultValue={i.purchasePrice ? toEuro(i.purchasePrice) : ''}
                      inputMode="decimal"
                      aria-label={`Prețul pentru ${i.name}`}
                      disabled={state.busy === i.id}
                      onBlur={(e) => {
                        const v = e.target.value.trim();
                        if (v !== (i.purchasePrice ? toEuro(i.purchasePrice) : '')) save(i.id, v);
                      }}
                    />
                  </td>
                  <td>{i.depreciated ? fmtEur(i.depreciated) : '-'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {state.error && <p className="adm-error adm-small">{state.error}</p>}
      {state.ok && <p className="adm-ok adm-small">{state.ok}</p>}
    </section>
  );
}
