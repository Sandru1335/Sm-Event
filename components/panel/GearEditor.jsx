'use client';

import { useState } from 'react';
import Link from 'next/link';
import Icon from '@/components/Icon';
import useBase from './useBase';

// Ce pleacă din depozit la eveniment. Bifezi „în dubă” la încărcare și „înapoi” după eveniment.
// `options`: echipamentele în folosință, cu câte bucăți sunt libere în ziua evenimentului.
export default function GearEditor({ eventId, initial, options, categories, readOnly = false }) {
  const base = useBase();
  const [gear, setGear] = useState(initial);
  const [pick, setPick] = useState('');
  const [qty, setQty] = useState(1);
  const [state, setState] = useState({ busy: false, error: '' });
  const free = Object.fromEntries(options.map((o) => [o.id, o.free]));

  async function save(next, log = false) {
    const prev = gear;
    setGear(next);
    setState({ busy: true, error: '' });
    const res = await fetch(`/api/team/events/${eventId}/gear`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ gear: next.map(({ equipmentId, qty: q, loaded, returned }) => ({ equipmentId, qty: q, loaded, returned })), log }),
    });
    const j = await res.json().catch(() => ({}));
    if (!res.ok) {
      setGear(prev);
      return setState({ busy: false, error: j.error || 'Nu s-a putut salva.' });
    }
    setGear(j.gear);
    setState({ busy: false, error: '' });
  }

  function add(e) {
    e.preventDefault();
    const id = Number(pick);
    const n = Math.max(1, Number.parseInt(qty, 10) || 1);
    if (!id) return;
    const opt = options.find((o) => o.id === id);
    const cur = gear.find((g) => g.equipmentId === id);
    const next = cur
      ? gear.map((g) => (g.equipmentId === id ? { ...g, qty: g.qty + n } : g))
      : [...gear, { equipmentId: id, name: opt.name, category: opt.category, qty: n, loaded: false, returned: false }];
    setPick('');
    setQty(1);
    save(next, true);
  }

  const setOne = (id, patch, log = false) =>
    save(
      gear.map((g) => (g.equipmentId === id ? { ...g, ...patch } : g)),
      log,
    );
  const total = gear.reduce((s, g) => s + g.qty, 0);
  const loaded = gear.filter((g) => g.loaded).length;
  const back = gear.filter((g) => g.returned).length;
  const byCat = categories.map(([k, l]) => [l, options.filter((o) => o.category === k)]).filter(([, list]) => list.length);

  return (
    <>
      <p className="adm-muted adm-small">
        {gear.length
          ? `${gear.length === 1 ? 'Un echipament' : `${gear.length} echipamente`}, ${total === 1 ? 'o bucată' : `${total} bucăți`}. În dubă: ${loaded} din ${gear.length}. Înapoi în depozit: ${back} din ${gear.length}.`
          : 'Nimic încă. Alege mai jos ce pleacă la eveniment.'}
      </p>
      {gear.length > 0 && (
        <div className="adm-scroll">
          <table className="adm-gear">
            <thead>
              <tr>
                <th>Echipament</th>
                <th>Buc.</th>
                <th>În dubă</th>
                <th>Înapoi</th>
                {!readOnly && <th aria-label="Scoate" />}
              </tr>
            </thead>
            <tbody>
              {gear.map((g) => (
                <tr key={g.equipmentId} className={g.returned ? 'is-back' : g.loaded ? 'is-loaded' : ''}>
                  <td>{g.name}</td>
                  <td>
                    {readOnly ? (
                      g.qty
                    ) : (
                      <input
                        type="number"
                        min={1}
                        max={10000}
                        defaultValue={g.qty}
                        key={`${g.equipmentId}-${g.qty}`}
                        aria-label={`Bucăți ${g.name}`}
                        className="adm-gear__qty"
                        onBlur={(e) => {
                          const n = Number.parseInt(e.target.value, 10);
                          if (n >= 1 && n !== g.qty) setOne(g.equipmentId, { qty: n }, true);
                          else e.target.value = g.qty;
                        }}
                      />
                    )}
                  </td>
                  <td>
                    <input type="checkbox" checked={g.loaded} disabled={state.busy} aria-label={`${g.name} e în dubă`} onChange={(e) => setOne(g.equipmentId, { loaded: e.target.checked })} />
                  </td>
                  <td>
                    <input type="checkbox" checked={g.returned} disabled={state.busy} aria-label={`${g.name} e înapoi`} onChange={(e) => setOne(g.equipmentId, { returned: e.target.checked })} />
                  </td>
                  {!readOnly && (
                    <td>
                      <button
                        type="button"
                        className="adm-x"
                        aria-label={`Scoate ${g.name}`}
                        title="Scoate"
                        onClick={() =>
                          save(
                            gear.filter((x) => x.equipmentId !== g.equipmentId),
                            true,
                          )
                        }
                      >
                        <Icon name="x" />
                      </button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {!readOnly &&
        (options.length ? (
          <form className="adm-row adm-row--wrap adm-gear__add" onSubmit={add}>
            <label className="field adm-grow">
              <span>Adaugă din depozit</span>
              <select value={pick} onChange={(e) => setPick(e.target.value)}>
                <option value="">Alege</option>
                {byCat.map(([label, list]) => (
                  <optgroup key={label} label={label}>
                    {list.map((o) => {
                      const left = free[o.id] - (gear.find((g) => g.equipmentId === o.id)?.qty || 0);
                      return (
                        <option key={o.id} value={o.id} disabled={left < 1}>
                          {o.name} ({left > 0 ? `${left} libere` : 'nimic liber'})
                        </option>
                      );
                    })}
                  </optgroup>
                ))}
              </select>
            </label>
            <label className="field adm-gear__addqty">
              <span>Buc.</span>
              <input type="number" min={1} max={10000} value={qty} onChange={(e) => setQty(e.target.value)} />
            </label>
            <button className="btn btn--small btn--ghost" type="submit" disabled={!pick || state.busy}>
              Adaugă
            </button>
          </form>
        ) : (
          <p className="adm-muted adm-small">
            Depozitul e gol. Adaugă echipamentele în <Link href={`${base}/depozit`}>Depozit</Link>.
          </p>
        ))}
      {state.error && <p className="adm-error adm-small">{state.error}</p>}
    </>
  );
}
