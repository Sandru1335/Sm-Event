'use client';

import { useState } from 'react';
import { fmtWhen } from '@/lib/dates';

// Notițele echipei la eveniment, cele noi primele.
export default function EventNotes({ eventId, initial, me }) {
  const [notes, setNotes] = useState(initial);
  const [text, setText] = useState('');
  const [state, setState] = useState({ busy: false, error: '' });

  async function add(e) {
    e.preventDefault();
    if (!text.trim()) return;
    setState({ busy: true, error: '' });
    const res = await fetch(`/api/team/events/${eventId}/notes`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text }),
    });
    const j = await res.json().catch(() => ({}));
    if (!res.ok) return setState({ busy: false, error: j.error || 'Nu s-a putut salva.' });
    setNotes((n) => [j.note, ...n]);
    setText('');
    setState({ busy: false, error: '' });
  }

  async function remove(id) {
    setState({ busy: true, error: '' });
    const res = await fetch(`/api/team/events/${eventId}/notes?note=${id}`, { method: 'DELETE' });
    const j = await res.json().catch(() => ({}));
    if (!res.ok) return setState({ busy: false, error: j.error || 'Nu s-a putut șterge.' });
    setNotes((n) => n.filter((x) => x.id !== id));
    setState({ busy: false, error: '' });
  }

  return (
    <>
      <form onSubmit={add}>
        <label className="field">
          <span>Notiță nouă</span>
          <textarea rows={2} maxLength={2000} value={text} onChange={(e) => setText(e.target.value)} placeholder="ex. Am vorbit cu mireasa, vrea manele abia după 01:00." />
        </label>
        <div className="adm-row">
          <button className="btn btn--small" type="submit" disabled={state.busy || !text.trim()}>
            Salvează notița
          </button>
          {state.error && <span className="adm-error adm-small">{state.error}</span>}
        </div>
      </form>
      {notes.length > 0 && (
        <ul className="adm-notes">
          {notes.map((n) => (
            <li key={n.id}>
              <p className="adm-muted adm-small">
                <strong>{n.actor}</strong> · {fmtWhen(n.at)}
                {n.actorSlug === me && (
                  <>
                    {' '}
                    <button type="button" className="adm-link" disabled={state.busy} onClick={() => remove(n.id)}>
                      șterge
                    </button>
                  </>
                )}
              </p>
              <p className="adm-notes__text">{n.text}</p>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
