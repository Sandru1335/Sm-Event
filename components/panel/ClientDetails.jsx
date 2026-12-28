'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

// Ce ține doar de client: când îl suni, DJ-ul propus, ce ne-a spus. Restul e la Eveniment.
export default function ClientDetails({ lead, djs }) {
  const router = useRouter();
  const [state, setState] = useState({ busy: false, error: '', ok: '' });

  async function onSubmit(e) {
    e.preventDefault();
    setState({ busy: true, error: '', ok: '' });
    const data = Object.fromEntries(new FormData(e.currentTarget));
    const res = await fetch(`/api/boss/leads/${lead.id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) });
    const j = await res.json().catch(() => ({}));
    if (!res.ok) return setState({ busy: false, error: j.error || 'Nu s-a putut salva.', ok: '' });
    setState({ busy: false, error: '', ok: 'Salvat.' });
    router.refresh();
  }

  return (
    <form className="adm-card adm-section" onSubmit={onSubmit}>
      <h2 className="adm-h2">Clientul</h2>
      <p className="adm-muted adm-small adm-lead">Numele, telefonul, data și locul se schimbă la Eveniment.</p>
      <div className="adm-grid">
        <label className="field">
          <span>Când îl suni</span>
          <input name="contactWhen" maxLength={120} defaultValue={lead.contactWhen} placeholder="ex. după 18:00" />
        </label>
        <label className="field">
          <span>DJ propus</span>
          <select name="dj" defaultValue={lead.dj}>
            <option value="">Nehotărât</option>
            {djs.map((d) => (
              <option key={d.slug} value={d.slug}>
                {d.name}
              </option>
            ))}
          </select>
        </label>
        <label className="field field--wide">
          <span>Ce ne-a spus</span>
          <textarea name="message" rows={3} maxLength={2000} defaultValue={lead.message} />
        </label>
      </div>
      <div className="adm-row">
        <button className="btn btn--small" type="submit" disabled={state.busy}>
          Salvează
        </button>
        {state.error && <span className="adm-error adm-small">{state.error}</span>}
        {state.ok && <span className="adm-ok adm-small">{state.ok}</span>}
      </div>
    </form>
  );
}
