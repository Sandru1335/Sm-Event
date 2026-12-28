'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

// Întâlnirea cu clientul: apare în calendarul boss-ului, în coloana Întâlniri.
export default function MeetingForm({ leadId, meetingAt }) {
  const router = useRouter();
  const [value, setValue] = useState(meetingAt);
  const [state, setState] = useState({ busy: false, error: '' });

  async function save(next) {
    setState({ busy: true, error: '' });
    const res = await fetch(`/api/boss/leads/${leadId}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ meetingAt: next }) });
    const j = await res.json().catch(() => ({}));
    if (!res.ok) return setState({ busy: false, error: j.error || 'Nu s-a putut salva.' });
    setState({ busy: false, error: '' });
    setValue(next);
    router.refresh();
  }

  return (
    <form
      className="adm-stage__meet"
      onSubmit={(e) => {
        e.preventDefault();
        save(value);
      }}
    >
      <label className="field">
        <span>Întâlnire cu clientul</span>
        <input type="datetime-local" value={value} step={1800} onChange={(e) => setValue(e.target.value)} />
      </label>
      <div className="adm-row">
        <button type="submit" className="btn btn--small btn--ghost" disabled={state.busy || !value || value === meetingAt}>
          {meetingAt ? 'Mută întâlnirea' : 'Stabilește'}
        </button>
        {meetingAt && (
          <button type="button" className="adm-link adm-small" disabled={state.busy} onClick={() => save('')}>
            Scoate
          </button>
        )}
      </div>
      {state.error && <p className="adm-error adm-small">{state.error}</p>}
    </form>
  );
}
