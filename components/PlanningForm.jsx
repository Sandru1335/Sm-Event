'use client';

import { useState } from 'react';
import { Q_SECTIONS } from '@/lib/questionnaire';
import PlanEditor, { toDraft, fromDraft } from './PlanEditor';
import PlanView from './PlanView';

const fmtSaved = (iso) =>
  new Intl.DateTimeFormat('ro-RO', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Bucharest' }).format(new Date(iso));

// Planificarea de pe pagina clientului: programul și muzica serii, apoi locația și contactul din ziua evenimentului.
// Un singur buton de salvat. Programul și muzica se blochează cu câteva zile înainte; restul rămâne deschis până în ziua evenimentului.
export default function PlanningForm({ token, plan, answers: initialAnswers, savedAt: initialSaved, open, planLocked, lockNote }) {
  const [draft, setDraft] = useState(() => toDraft(plan));
  const [answers, setAnswers] = useState(initialAnswers || {});
  const [savedAt, setSavedAt] = useState(initialSaved || '');
  const [state, setState] = useState({ busy: false, error: '', ok: false });

  const touch = () => setState((s) => ({ ...s, ok: false }));
  const set = (key) => (e) => {
    setAnswers((a) => ({ ...a, [key]: e.target.value }));
    touch();
  };

  async function onSubmit(e) {
    e.preventDefault();
    setState({ busy: true, error: '', ok: false });
    try {
      const body = planLocked ? { answers } : { answers, plan: fromDraft(draft) };
      const res = await fetch(`/api/chestionar/${token}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      const j = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(j.error || 'Nu s-a putut salva.');
      setAnswers(j.event.answers);
      if (!planLocked) setDraft(toDraft(j.event.plan));
      setSavedAt(j.event.qSavedAt);
      setState({ busy: false, error: '', ok: true });
    } catch (err) {
      setState({ busy: false, error: err.message, ok: false });
    }
  }

  return (
    <form className="quest" onSubmit={onSubmit}>
      {planLocked ? (
        <section className="plan">
          <h2 className="plan__title">Programul și muzica</h2>
          <p className="plan__hint">{lockNote}</p>
          <PlanView plan={plan} empty="Nu ne-ai trimis programul și muzica. Scrie-ne și le punem noi." />
        </section>
      ) : (
        <PlanEditor
          draft={draft}
          disabled={!open}
          onChange={(d) => {
            setDraft(d);
            touch();
          }}
        />
      )}

      {Q_SECTIONS.map((s) => (
        <fieldset key={s.title} className="quest__section" disabled={!open}>
          <legend>{s.title}</legend>
          <div className="quest__grid">
            {s.fields.map((f) => (
              <label key={f.key} className={`field${f.type === 'textarea' || f.type === 'text' ? ' field--wide' : ''}`}>
                <span>{f.label}</span>
                {f.type === 'textarea' ? (
                  <textarea rows={3} maxLength={3000} value={answers[f.key] || ''} onChange={set(f.key)} />
                ) : (
                  <input type={f.type === 'time' ? 'time' : 'text'} maxLength={200} value={answers[f.key] || ''} onChange={set(f.key)} />
                )}
                {f.hint && <em className="quest__hint">{f.hint}</em>}
              </label>
            ))}
          </div>
        </fieldset>
      ))}

      {open && (
        <div className="quest__save">
          <button className="btn" type="submit" disabled={state.busy}>
            {state.busy ? 'Se salvează…' : 'Salvează'}
          </button>
          <p role="status" aria-live="polite" className={state.error ? 'quest__error' : 'quest__ok'}>
            {state.error || (state.ok ? 'Salvat. Mulțumim! Poți reveni oricând să schimbi ceva.' : savedAt ? `Ultima salvare: ${fmtSaved(savedAt)}.` : '')}
          </p>
        </div>
      )}
    </form>
  );
}
