'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import PlanView from '../PlanView';
import PlanEditor, { toDraft, fromDraft } from '../PlanEditor';

// Planul serii pe pagina echipei. DJ-ul îl poate schimba oricând, și după ce s-a blocat pentru client,
// și are notițele lui, pe care clientul nu le vede.
export default function TeamPlan({ eventId, plan, starter, djNotes: initialNotes, locked }) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(() => toDraft(plan?.moments?.length ? plan : starter));
  const [djNotes, setDjNotes] = useState(initialNotes);
  const [state, setState] = useState({ busy: false, error: '' });

  async function save() {
    setState({ busy: true, error: '' });
    const res = await fetch(`/api/team/events/${eventId}/plan`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ plan: fromDraft(draft), djNotes }),
    });
    const j = await res.json().catch(() => ({}));
    if (!res.ok) return setState({ busy: false, error: j.error || 'Nu s-a putut salva.' });
    setDraft(toDraft(j.plan));
    setState({ busy: false, error: '' });
    setEditing(false);
    router.refresh();
  }

  if (!editing) {
    return (
      <>
        <PlanView plan={plan} djNotes={initialNotes} />
        <p className="adm-row adm-section">
          <button type="button" className="btn btn--small btn--ghost" onClick={() => setEditing(true)}>
            Schimbă planul
          </button>
          <span className="adm-muted adm-small">{locked ? 'Clientul nu-l mai poate schimba: doar voi.' : 'Și clientul îl poate schimba de pe pagina lui.'}</span>
        </p>
      </>
    );
  }

  return (
    <div className="adm-planedit">
      <PlanEditor draft={draft} onChange={setDraft} disabled={state.busy} />
      <label className="field">
        <span>Notițele DJ-ului (clientul nu le vede)</span>
        <textarea rows={3} maxLength={3000} value={djNotes} onChange={(e) => setDjNotes(e.target.value)} />
      </label>
      <div className="adm-row">
        <button type="button" className="btn btn--small" onClick={save} disabled={state.busy}>
          {state.busy ? 'Se salvează…' : 'Salvează planul'}
        </button>
        <button type="button" className="adm-link" onClick={() => setEditing(false)}>
          Renunță
        </button>
        {state.error && <span className="adm-error adm-small">{state.error}</span>}
      </div>
    </div>
  );
}
