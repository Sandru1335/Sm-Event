'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { fmtEur, toCents, toEuro } from '@/lib/money';
import FormFoot from './FormFoot';
import useSave from './useSave';
import { useUnsaved } from './UnsavedGuard';

const euro = (v) => (v ? toEuro(v) : '');

// Amortizarea: cât a costat fiecare echipament (totalul pentru toate bucățile), împărțit la ani × evenimente pe an.
// Echipamentele le adaugă echipa, în Depozit.
export default function DepreciationSettings({ years, eventsPerYear, items }) {
  const router = useRouter();
  const [f, setF] = useState({ years, eventsPerYear });
  const [prices, setPrices] = useState(() => Object.fromEntries(items.map((i) => [i.id, euro(i.purchasePrice)])));
  const [dirty, setDirty] = useState(false);
  const { state, save, clear } = useSave();
  useUnsaved(dirty);
  const touch = () => (setDirty(true), clear());

  async function onSubmit(e) {
    e.preventDefault();
    const changed = Object.fromEntries(items.filter((i) => prices[i.id] !== euro(i.purchasePrice)).map((i) => [i.id, prices[i.id]]));
    if (!(await save('/api/boss/depreciation', 'PUT', { ...f, prices: changed }))) return;
    setDirty(false);
    router.refresh();
  }

  const total = items.reduce((s, i) => s + (toCents(prices[i.id]) || 0), 0);
  const uses = (Number(f.years) || 0) * (Number(f.eventsPerYear) || 0);

  return (
    <form className="adm-card" onSubmit={onSubmit}>
      <p className="adm-muted adm-lead">
        Fiecare echipament dus la un eveniment scade din profit o parte din prețul lui.
        {uses > 0 && ` Acum, unul de 1.000 € scade ${fmtEur(Math.round(100000 / uses))} pe eveniment, până se amortizează de tot.`}
      </p>
      <div className="adm-fields">
        <label className="field">
          <span>În câți ani se amortizează</span>
          <input type="number" min={1} max={20} required value={f.years} onChange={(e) => (setF({ ...f, years: e.target.value }), touch())} />
        </label>
        <label className="field">
          <span>Cam câte evenimente pe an</span>
          <input type="number" min={1} max={500} required value={f.eventsPerYear} onChange={(e) => (setF({ ...f, eventsPerYear: e.target.value }), touch())} />
        </label>
      </div>
      {items.length === 0 ? (
        <p className="adm-muted adm-section">Depozitul e gol. După ce adăugați echipamentul acolo, prețurile se trec aici.</p>
      ) : (
        <table className="adm-fin adm-section">
          <thead>
            <tr>
              <th>Echipament</th>
              <th>Buc.</th>
              <th>Preț total (€)</th>
              <th className="adm-hide-sm">Amortizat</th>
            </tr>
          </thead>
          <tbody>
            {items.map((i) => (
              <tr key={i.id}>
                <td>{i.name}</td>
                <td>{i.qty}</td>
                <td>
                  <span className="field">
                    <input className="adm-price" value={prices[i.id]} inputMode="decimal" aria-label={`Prețul pentru ${i.name}`} onChange={(e) => (setPrices({ ...prices, [i.id]: e.target.value }), touch())} />
                  </span>
                </td>
                <td className="adm-hide-sm">{i.depreciated ? fmtEur(i.depreciated) : ''}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <td colSpan={2}>Total</td>
              <td>{fmtEur(total)}</td>
              <td className="adm-hide-sm" />
            </tr>
          </tfoot>
        </table>
      )}
      <FormFoot state={state} stick />
    </form>
  );
}
