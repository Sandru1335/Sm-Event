'use client';

import { useState } from 'react';

const TEXT_LABEL = {
  advanceReminder: 'Textul reamintirii de avans',
  planningReminder: 'Textul pentru planificare',
  thanks: 'Textul de mulțumire',
};

// Cele șase mesaje automate, cu buton pornit/oprit. Textele pentru clienți se pot schimba.
export default function AutoMessagesSettings({ initial, messages, editable, defaults, ready }) {
  const [f, setF] = useState(initial);
  const [open, setOpen] = useState('');
  const [state, setState] = useState({ busy: false, error: '', ok: '' });

  async function onSubmit(e) {
    e.preventDefault();
    setState({ busy: true, error: '', ok: '' });
    const res = await fetch('/api/boss/auto', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(f) });
    const j = await res.json().catch(() => ({}));
    if (!res.ok) return setState({ busy: false, error: j.error || 'Nu s-a putut salva.', ok: '' });
    setState({ busy: false, error: '', ok: 'Salvat.' });
  }

  return (
    <form className="adm-card" onSubmit={onSubmit}>
      <h2 className="adm-h2">Mesaje automate</h2>
      <p className="adm-muted adm-lead">
        Pleacă singure pe email, o singură dată, între 9 și 20. Clienții le primesc doar dacă au email.
        {!ready && ' Acum nu pleacă nimic: lipsesc emailul pe server sau SITE_URL.'}
      </p>
      <ul className="adm-auto">
        {messages.map((m) => (
          <li key={m.key}>
            <label className="adm-check">
              <input type="checkbox" checked={Boolean(f[m.key])} onChange={(e) => setF({ ...f, [m.key]: e.target.checked })} />
              <span>
                <strong>{m.label}</strong>
                <span className="adm-muted adm-small"> {m.hint}</span>
              </span>
            </label>
            {editable.includes(m.key) && (
              <button type="button" className="adm-link adm-small" onClick={() => setOpen(open === m.key ? '' : m.key)}>
                {open === m.key ? 'Ascunde textul' : 'Schimbă textul'}
              </button>
            )}
            {open === m.key && (
              <label className="field">
                <span>{TEXT_LABEL[m.key]}</span>
                <textarea rows={9} maxLength={3000} value={f.texts[m.key]} onChange={(e) => setF({ ...f, texts: { ...f.texts, [m.key]: e.target.value } })} />
                <em className="adm-muted adm-small">
                  Se înlocuiesc singure: {'{prenume}'}, {'{eveniment}'}, {m.key !== 'thanks' && '{link}, '}
                  {m.key === 'advanceReminder' && '{suma}, '}
                  {m.key === 'planningReminder' && '{zile}, '}
                  {m.key === 'thanks' && '{recenzie}, '}
                  {'{nume}'}.{' '}
                  <button type="button" className="adm-link" onClick={() => setF({ ...f, texts: { ...f.texts, [m.key]: defaults[m.key] } })}>
                    Textul de la început
                  </button>
                </em>
              </label>
            )}
            {m.key === 'thanks' && (
              <label className="field">
                <span>Linkul de recenzie Google (opțional)</span>
                <input value={f.reviewUrl} maxLength={500} placeholder="https://g.page/r/…/review" onChange={(e) => setF({ ...f, reviewUrl: e.target.value })} />
              </label>
            )}
          </li>
        ))}
      </ul>
      <div className="adm-row adm-row--end">
        {state.error && <p className="adm-error">{state.error}</p>}
        {state.ok && <p className="adm-ok">{state.ok}</p>}
        <button className="btn" type="submit" disabled={state.busy}>
          Salvează
        </button>
      </div>
    </form>
  );
}
