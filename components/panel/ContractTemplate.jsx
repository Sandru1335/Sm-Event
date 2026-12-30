'use client';

import { useRef, useState } from 'react';
import useRefresh from './useRefresh';
import Icon from '@/components/Icon';
import ClauseText from '@/components/ClauseText';
import { CONTRACT_FIELDS, exampleValues, fillClauses } from '@/lib/templates';
import FieldPicker, { insertAt } from './FieldPicker';
import FormFoot from './FormFoot';
import useSave from './useSave';
import { useUnsaved } from './UnsavedGuard';

let seq = 0;
const withKey = (c) => ({ ...c, key: ++seq });
const EXAMPLE = exampleValues(CONTRACT_FIELDS);

// Clauzele contractului: le scrii, le muți, le scoți. În dreapta vezi contractul cu un client de exemplu.
export default function ContractTemplate({ clauses: initial }) {
  const refresh = useRefresh();
  const [clauses, setClauses] = useState(() => initial.map(withKey));
  const [dirty, setDirty] = useState(false);
  const { state, save, clear } = useSave();
  useUnsaved(dirty);
  const last = useRef(null); // ultimul text în care ai scris
  const box = useRef(null);

  const change = (next) => (setClauses(next), setDirty(true), clear());
  const set = (key, patch) => change(clauses.map((c) => (c.key === key ? { ...c, ...patch } : c)));
  const move = (i, d) => {
    const next = [...clauses];
    [next[i], next[i + d]] = [next[i + d], next[i]];
    change(next);
  };
  const pick = (field) => insertAt(last.current?.isConnected ? last.current : box.current.querySelector('fieldset:last-of-type textarea'), field);

  async function onSubmit(e) {
    e.preventDefault();
    if (!(await save('/api/boss/templates/contract', 'PUT', { clauses: clauses.map(({ key, ...c }) => c) }))) return;
    setDirty(false);
    refresh();
  }

  return (
    <form className="adm-card adm-template" onSubmit={onSubmit}>
      <div className="adm-template__main" ref={box}>
        {clauses.map((c, i) => (
          <fieldset key={c.key} className="adm-clause">
            <legend className="sr-only">Clauza {i + 1}</legend>
            <div className="adm-clause__top">
              <label className="field">
                <span>Titlul clauzei</span>
                <input value={c.title} maxLength={120} onChange={(e) => set(c.key, { title: e.target.value })} />
              </label>
              <button type="button" className="adm-x" disabled={i === 0} onClick={() => move(i, -1)} aria-label={`Mută mai sus: ${c.title}`} title="Mai sus">
                <Icon name="up" />
              </button>
              <button type="button" className="adm-x" disabled={i === clauses.length - 1} onClick={() => move(i, 1)} aria-label={`Mută mai jos: ${c.title}`} title="Mai jos">
                <Icon name="down" />
              </button>
              <button type="button" className="adm-x" onClick={() => change(clauses.filter((x) => x.key !== c.key))} aria-label={`Scoate: ${c.title}`} title="Scoate">
                <Icon name="x" />
              </button>
            </div>
            <label className="field">
              <span>Textul</span>
              <textarea rows={4} maxLength={8000} value={c.text} onFocus={(e) => (last.current = e.target)} onChange={(e) => set(c.key, { text: e.target.value })} />
            </label>
          </fieldset>
        ))}
        <button type="button" className="btn btn--small btn--ghost adm-template__add" onClick={() => change([...clauses, withKey({ title: '', text: '' })])}>
          + Clauză
        </button>
      </div>
      <aside className="adm-template__side">
        <FieldPicker fields={CONTRACT_FIELDS} onPick={pick} />
        <h2 className="adm-h2">Cum arată, cu un client de exemplu</h2>
        <ClauseText className="adm-preview" clauses={fillClauses(clauses, EXAMPLE)} />
      </aside>
      <FormFoot state={state} stick left={<span className="adm-muted adm-small">Contractele deja făcute rămân cu textul lor.</span>} />
    </form>
  );
}
