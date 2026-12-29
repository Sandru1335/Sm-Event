'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import FormFoot from './FormFoot';
import useSave from './useSave';
import { useUnsaved } from './UnsavedGuard';
import PlanView from '../PlanView';
import PlanEditor, { toDraft, fromDraft } from '../PlanEditor';

// Planul serii pe pagina echipei. DJ-ul îl poate schimba oricând, și după ce s-a blocat pentru client,
// și are notițele lui, pe care clientul nu le vede.
export default function TeamPlan({ eventId, plan, starter, djNotes: initialNotes, locked }) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(() => toDraft(plan?.moments?.length ? plan : starter));
  const [djNotes, setDjNotes] = useState(initialNotes);
  const [dirty, setDirty] = useState(false);
  const { state, save: send } = useSave();
  useUnsaved(editing && dirty);

  async function save() {
    const j = await send(`/api/team/events/${eventId}/plan`, 'PUT', { plan: fromDraft(draft), djNotes });
    if (!j) return;
    setDraft(toDraft(j.plan));
    setDirty(false);
    setEditing(false);
    router.refresh();
  }

  // Renunți: revine planul salvat.
  function cancel() {
    setDraft(toDraft(plan?.moments?.length ? plan : starter));
    setDjNotes(initialNotes);
    setDirty(false);
    setEditing(false);
  }

  if (!editing) {
    return (
      <>
        <PlanView plan={plan} djNotes={initialNotes} />
        <FormFoot left={<span className="adm-muted adm-small">{locked ? 'Clientul nu-l mai poate schimba: doar voi.' : 'Și clientul îl poate schimba de pe pagina lui.'}</span>}>
          <button type="button" className="btn btn--small btn--ghost" onClick={() => setEditing(true)}>
            Schimbă planul
          </button>
        </FormFoot>
      </>
    );
  }

  return (
    <div className="adm-planedit">
      <PlanEditor draft={draft} onChange={(d) => (setDraft(d), setDirty(true))} disabled={state.busy} />
      <label className="field">
        <span>Notițele DJ-ului (clientul nu le vede)</span>
        <textarea rows={3} maxLength={3000} value={djNotes} onChange={(e) => (setDjNotes(e.target.value), setDirty(true))} />
      </label>
      <FormFoot
        state={state}
        left={
          <button type="button" className="adm-link" onClick={cancel}>
            Renunță
          </button>
        }
      >
        <button type="button" className="btn btn--small" onClick={save} disabled={state.busy}>
          {state.busy ? 'Se salvează…' : 'Salvează'}
        </button>
      </FormFoot>
    </div>
  );
}
