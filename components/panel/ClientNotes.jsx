'use client';

import { useState } from 'react';

// Notițele boss-ului despre client. Se salvează când ieși din câmp.
export default function ClientNotes({ leadId, notes: initial }) {
  const [notes, setNotes] = useState(initial);
  const [saved, setSaved] = useState(initial);
  const [state, setState] = useState({ busy: false, error: '', ok: '' });

  async function save() {
    if (notes === saved) return;
    setState({ busy: true, error: '', ok: '' });
    const res = await fetch(`/api/boss/leads/${leadId}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ notes }) });
    const j = await res.json().catch(() => ({}));
    if (!res.ok) return setState({ busy: false, error: j.error || 'Nu s-a putut salva.', ok: '' });
    setSaved(notes);
    setState({ busy: false, error: '', ok: 'Salvat.' });
  }

  return (
    <section className="adm-card adm-section">
      <h2 className="adm-h2">Notițele tale</h2>
      <label className="field">
        <span className="sr-only">Notițe</span>
        <textarea rows={5} maxLength={2000} value={notes} onChange={(e) => setNotes(e.target.value)} onBlur={save} placeholder="ex. vrea lumini albe la primul dans, revin joi" />
      </label>
      <p className="adm-small">
        {state.error && <span className="adm-error">{state.error}</span>}
        {state.ok && <span className="adm-ok">{state.ok}</span>}
      </p>
    </section>
  );
}
