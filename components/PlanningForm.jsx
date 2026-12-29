'use client';

import { useState } from 'react';
import { Q_SECTIONS } from '@/lib/questionnaire';
import { api } from '@/lib/api';
import PlanEditor, { toDraft, fromDraft } from './PlanEditor';
import PlanView from './PlanView';
import { useUnsaved } from './panel/UnsavedGuard';

const fmtSaved = (iso) =>
  new Intl.DateTimeFormat('ro-RO', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Bucharest' }).format(new Date(iso));

// Planificarea de pe pagina clientului: programul și muzica serii, apoi locația și contactul din ziua evenimentului.
// Un singur buton de salvat. Programul și muzica se blochează cu câteva zile înainte; restul rămâne deschis până în ziua evenimentului.
export default function PlanningForm({ token, plan, answers: initialAnswers, savedAt: initialSaved, open, planLocked, lockNote }) {
  const [draft, setDraft] = useState(() => toDraft(plan));
  const [answers, setAnswers] = useState(initialAnswers || {});
  const [savedAt, setSavedAt] = useState(initialSaved || '');
  const [state, setState] = useState({ busy: false, error: '', ok: false });
  const [dirty, setDirty] = useState(false);
  useUnsaved(dirty);

  const touch = () => {
    setDirty(true);
    setState((s) => ({ ...s, ok: false }));
  };
  const set = (key) => (e) => {
    setAnswers((a) => ({ ...a, [key]: e.target.value }));
    touch();
  };

  async function onSubmit(e) {
    e.preventDefault();
    setState({ busy: true, error: '', ok: false });
    const j = await api(`/api/chestionar/${token}`, 'POST', planLocked ? { answers } : { answers, plan: fromDraft(draft) });
    if (j.error) return setState({ busy: false, error: j.error, ok: false });
    setAnswers(j.event.answers);
    if (!planLocked) setDraft(toDraft(j.event.plan));
    setSavedAt(j.event.qSavedAt);
    setDirty(false);
    setState({ busy: false, error: '', ok: true });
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
          <p role="status" aria-live="polite" className={`quest__status${state.error ? ' is-bad' : state.ok ? ' is-ok' : ''}`}>
            {state.error || (state.ok ? 'Salvat. Poți reveni oricând.' : dirty ? 'Nesalvat' : savedAt ? `Salvat pe ${fmtSaved(savedAt)}` : '')}
          </p>
          <button className="btn" type="submit" disabled={state.busy}>
            {state.busy ? 'Se salvează…' : 'Salvează'}
          </button>
        </div>
      )}
    </form>
  );
}
