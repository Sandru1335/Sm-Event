'use client';

import Icon from '@/components/Icon';
import { useState } from 'react';
import FormFoot from './FormFoot';
import useSave from './useSave';
import { useUnsaved } from './UnsavedGuard';
import '../plan.css';

// Setări → Seara: momentele cu care pornește planul fiecărui tip de eveniment, cu limita de piese,
// cu câte zile înainte se blochează planul pentru client și lista fixă de pregătire.
export default function PlanSettings({ initial, types }) {
  const [templates, setTemplates] = useState(initial.templates);
  const [type, setType] = useState(types[0]);
  const [lockDays, setLockDays] = useState(initial.lockDays);
  const [prep, setPrep] = useState(initial.prep.join('\n'));
  const [dirty, setDirty] = useState(false);
  const { state, save, clear } = useSave();
  useUnsaved(dirty);
  const touch = () => (setDirty(true), clear());
  const list = templates[type] || [];
  const setList = (next) => {
    setTemplates({ ...templates, [type]: next });
    touch();
  };
  const move = (i, dir) => {
    const next = [...list];
    const j = i + dir;
    if (j < 0 || j >= next.length) return;
    [next[i], next[j]] = [next[j], next[i]];
    setList(next);
  };

  async function onSubmit(e) {
    e.preventDefault();
    const j = await save('/api/boss/plan', 'PUT', { templates, lockDays, prep: prep.split('\n') });
    if (!j) return;
    setTemplates(j.templates);
    setPrep(j.prep.join('\n'));
    setDirty(false);
  }

  return (
    <form className="adm-card" onSubmit={onSubmit}>
      <section>
        <h2 className="adm-h2">Momentele serii</h2>
        <p className="adm-muted adm-lead">
          Cu ele pornește planul de pe pagina clientului, după titlul evenimentului: „Nuntă Ana și Mihai” ia momentele de la Nunți. Clientul le poate muta, scoate sau adăuga altele. Planurile deja începute nu se
          schimbă.
        </p>
        <div className="adm-tabs" role="group" aria-label="Tipul evenimentului">
          {types.map((t) => (
            <button key={t} type="button" className="chip" aria-pressed={type === t} onClick={() => setType(t)}>
              {t}
              <span className="adm-muted">{(templates[t] || []).length}</span>
            </button>
          ))}
        </div>
        <ol className="adm-tpl">
          {list.map((m, i) => (
            <li key={i}>
              <input aria-label="Momentul" value={m.name} maxLength={60} onChange={(e) => setList(list.map((x, k) => (k === i ? { ...x, name: e.target.value } : x)))} />
              <label className="adm-tpl__limit">
                <span>piese, cel mult</span>
                <input type="number" min={1} max={20} value={m.limit} onChange={(e) => setList(list.map((x, k) => (k === i ? { ...x, limit: e.target.value } : x)))} />
              </label>
              <span className="plan__tools">
                <button type="button" onClick={() => move(i, -1)} disabled={i === 0} aria-label={`Mută „${m.name}” mai sus`}>
                  <Icon name="up" />
                </button>
                <button type="button" onClick={() => move(i, 1)} disabled={i === list.length - 1} aria-label={`Mută „${m.name}” mai jos`}>
                  <Icon name="down" />
                </button>
                <button type="button" onClick={() => setList(list.filter((_, k) => k !== i))} aria-label={`Scoate „${m.name}”`}>
                  <Icon name="x" />
                </button>
              </span>
            </li>
          ))}
        </ol>
        <button type="button" className="adm-link" onClick={() => setList([...list, { name: '', limit: 3 }])}>
          + Moment
        </button>
      </section>

      <div className="adm-split adm-section">
        <section>
          <h2 className="adm-h2">Blocarea planului</h2>
          <label className="field">
            <span>Cu câte zile înainte nu mai poate clientul schimba programul și muzica</span>
            <input type="number" min={0} max={60} value={lockDays} onChange={(e) => (setLockDays(e.target.value), touch())} required />
            <em className="adm-muted adm-small">După aceea doar echipa le mai schimbă. Locația și contactul rămân deschise până în ziua evenimentului.</em>
          </label>
        </section>

        <section>
          <h2 className="adm-h2">Lista de pregătire</h2>
          <label className="field">
            <span>Ce trebuie luat la fiecare eveniment, câte unul pe rând</span>
            <textarea rows={7} value={prep} onChange={(e) => (setPrep(e.target.value), touch())} />
            <em className="adm-muted adm-small">Apare pe pagina evenimentului, cu bife, și pe fișa A4.</em>
          </label>
        </section>
      </div>

      <FormFoot state={state} stick />
    </form>
  );
}
