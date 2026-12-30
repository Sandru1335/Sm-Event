'use client';

import { useRef, useState } from 'react';
import useRefresh from './useRefresh';
import { CATEGORIES, fmtEur } from '@/lib/money';
import { OFFER_FIELDS, exampleValues, fillMessage } from '@/lib/templates';
import FieldPicker, { insertAt } from './FieldPicker';
import FormFoot from './FormFoot';
import useSave from './useSave';
import { useUnsaved } from './UnsavedGuard';

const EXAMPLE = exampleValues(OFFER_FIELDS);

// Cu ce pornește fiecare ofertă nouă și mesajul de WhatsApp cu care pleacă. Restul se schimbă pe ofertă, pentru fiecare client.
export default function OfferTemplate({ template, packages }) {
  const refresh = useRefresh();
  const [f, setF] = useState(template);
  const [dirty, setDirty] = useState(false);
  const { state, save, clear } = useSave();
  useUnsaved(dirty);
  const message = useRef(null);
  const set = (patch) => (setF((x) => ({ ...x, ...patch })), setDirty(true), clear());
  const qty = (id) => f.packages.find((p) => p.id === id)?.qty || 0;
  const toggle = (id, on) => set({ packages: on ? [...f.packages, { id, qty: 1 }] : f.packages.filter((p) => p.id !== id) });
  const setQty = (id, n) => set({ packages: f.packages.map((p) => (p.id === id ? { ...p, qty: n } : p)) });

  async function onSubmit(e) {
    e.preventDefault();
    if (!(await save('/api/boss/templates/oferta', 'PUT', f))) return;
    setDirty(false);
    refresh();
  }

  return (
    <form className="adm-card adm-template" onSubmit={onSubmit}>
      <div className="adm-template__main">
        <section>
          <h2 className="adm-h2">Pachete puse din start</h2>
          {packages.length === 0 && <p className="adm-muted">Niciun pachet în Setări, la Pachete.</p>}
          <ul className="adm-packpick">
            {packages.map((p) => (
              <li key={p.id}>
                <label className="adm-check">
                  <input type="checkbox" checked={qty(p.id) > 0} onChange={(e) => toggle(p.id, e.target.checked)} />
                  <span>
                    {p.name} <span className="adm-muted adm-small">{Object.fromEntries(CATEGORIES)[p.category]}, {p.price ? fmtEur(p.price) : 'fără preț'}</span>
                  </span>
                </label>
                {qty(p.id) > 0 && (
                  <label className="field adm-packpick__qty">
                    <span className="sr-only">Bucăți: {p.name}</span>
                    <input type="number" min={1} max={999} inputMode="numeric" value={qty(p.id)} onChange={(e) => setQty(p.id, Number(e.target.value) || 1)} />
                  </label>
                )}
              </li>
            ))}
          </ul>
        </section>
        <label className="field adm-offer__add">
          <span>Câte zile e valabilă (gol: fără termen)</span>
          <input type="number" min={1} max={365} inputMode="numeric" value={f.validDays} onChange={(e) => set({ validDays: e.target.value })} />
        </label>
        <label className="field">
          <span>Mesajul de pe ofertă, de unde pornești la fiecare client</span>
          <textarea rows={3} maxLength={1000} value={f.note} onChange={(e) => set({ note: e.target.value })} placeholder="ex. Prețul include transportul și montajul în Timișoara." />
        </label>
        <label className="field">
          <span>Condițiile ofertei, la fel pentru toți (apar la sfârșitul ei)</span>
          <textarea rows={6} maxLength={6000} value={f.conditions} onChange={(e) => set({ conditions: e.target.value })} />
        </label>
        <label className="field">
          <span>Mesajul de WhatsApp cu care o trimiți</span>
          <textarea ref={message} rows={7} maxLength={2000} value={f.message} onChange={(e) => set({ message: e.target.value })} />
        </label>
      </div>
      <aside className="adm-template__side">
        <FieldPicker fields={OFFER_FIELDS} onPick={(field) => insertAt(message.current, field)} />
        <h2 className="adm-h2">Mesajul, cu un client de exemplu</h2>
        <p className="adm-preview adm-doc__note">{fillMessage(f.message, EXAMPLE)}</p>
        <p className="adm-muted adm-small">Un rând cu un câmp gol nu se trimite. De exemplu, valabilitatea, când oferta n-are termen.</p>
      </aside>
      <FormFoot state={state} stick left={<span className="adm-muted adm-small">Ofertele deja începute rămân cum sunt.</span>} />
    </form>
  );
}
