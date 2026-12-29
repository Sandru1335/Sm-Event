'use client';

import Icon from '@/components/Icon';
import { useState } from 'react';
import FormFoot from './FormFoot';

// Setări → Seara: momentele cu care pornește planul fiecărui tip de eveniment, cu limita de piese,
// cu câte zile înainte se blochează planul pentru client și lista fixă de pregătire.
export default function PlanSettings({ initial, types }) {
  const [templates, setTemplates] = useState(initial.templates);
  const [type, setType] = useState(types[0]);
  const [lockDays, setLockDays] = useState(initial.lockDays);
  const [prep, setPrep] = useState(initial.prep.join('\n'));
  const [state, setState] = useState({ busy: false, error: '', ok: '' });
  const list = templates[type] || [];
  const setList = (next) => {
    setTemplates({ ...templates, [type]: next });
    setState((s) => ({ ...s, ok: '' }));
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
    setState({ busy: true, error: '', ok: '' });
    const res = await fetch('/api/boss/plan', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ templates, lockDays, prep: prep.split('\n') }),
    });
    const j = await res.json().catch(() => ({}));
    if (!res.ok) return setState({ busy: false, error: j.error || 'Nu s-a putut salva.', ok: '' });
    setTemplates(j.templates);
    setPrep(j.prep.join('\n'));
    setState({ busy: false, error: '', ok: 'Salvat.' });
  }

  return (
    <form className="adm-stack" onSubmit={onSubmit}>
      <section className="adm-card">
        <h2 className="adm-h2">Momentele serii</h2>
        <p className="adm-muted adm-lead">
          Cu ele pornește planul clientului. Șablonul se alege după ce scrie la eveniment: „Nunta Ana și Mihai” pornește de la Nunți, ce nu se potrivește pornește de la Altele. Clientul le poate muta,
          scoate sau adăuga altele. Planurile începute nu se schimbă.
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
                <span>piese</span>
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
        <button type="button" className="btn btn--small btn--ghost" onClick={() => setList([...list, { name: '', limit: 3 }])}>
          + Moment
        </button>
      </section>

      <div className="adm-split">
        <section className="adm-card">
          <h2 className="adm-h2">Blocarea planului</h2>
          <label className="field">
            <span>Cu câte zile înainte nu mai poate clientul schimba programul și muzica</span>
            <input type="number" min={0} max={60} value={lockDays} onChange={(e) => setLockDays(e.target.value)} required />
            <em className="adm-muted adm-small">După aceea doar echipa le mai schimbă. Locația și contactul rămân deschise până în ziua evenimentului.</em>
          </label>
        </section>

        <section className="adm-card">
          <h2 className="adm-h2">Lista de pregătire</h2>
          <label className="field">
            <span>Ce trebuie luat la fiecare eveniment, câte unul pe rând</span>
            <textarea rows={7} value={prep} onChange={(e) => setPrep(e.target.value)} />
            <em className="adm-muted adm-small">Apare pe pagina evenimentului, cu bife, și pe fișa A4.</em>
          </label>
        </section>
      </div>

      <FormFoot state={state}>
        <button className="btn btn--small" type="submit" disabled={state.busy}>
          Salvează
        </button>
      </FormFoot>
    </form>
  );
}
