'use client';

import { useState } from 'react';

export default function NumberingSettings({ series, year, next }) {
  const [state, setState] = useState({ busy: false, error: '', ok: '' });
  const [preview, setPreview] = useState({ series, next });

  async function onSubmit(e) {
    e.preventDefault();
    setState({ busy: true, error: '', ok: '' });
    const res = await fetch('/api/boss/numbering', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(preview) });
    const j = await res.json().catch(() => ({}));
    if (!res.ok) return setState({ busy: false, error: j.error || 'Nu s-a putut salva.', ok: '' });
    setState({ busy: false, error: '', ok: 'Salvat.' });
  }

  const code = `${String(preview.series || '').toUpperCase()}-${year}/${String(preview.next || '').padStart(3, '0')}`;

  return (
    <form className="adm-card" onSubmit={onSubmit}>
      <h2 className="adm-h2">Numerotarea contractelor</h2>
      <p className="adm-muted adm-lead">
        Dacă ai deja contracte pe hârtie anul acesta, pune numărul de la care continui. Următorul contract va fi <strong>{code}</strong>.
      </p>
      <div className="adm-grid">
        <label className="field">
          <span>Serie</span>
          <input value={preview.series} maxLength={15} onChange={(e) => setPreview({ ...preview, series: e.target.value })} required />
        </label>
        <label className="field">
          <span>Următorul număr ({year})</span>
          <input type="number" min={1} max={99999} value={preview.next} onChange={(e) => setPreview({ ...preview, next: e.target.value })} required />
        </label>
      </div>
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
