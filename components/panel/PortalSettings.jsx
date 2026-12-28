'use client';

import { useState } from 'react';

// Ce vede clientul pe pagina lui la Contract și la Plăți.
export default function PortalSettings({ initial }) {
  const [f, setF] = useState(initial);
  const [state, setState] = useState({ busy: false, error: '', ok: '' });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  async function onSubmit(e) {
    e.preventDefault();
    setState({ busy: true, error: '', ok: '' });
    const res = await fetch('/api/boss/portal', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(f) });
    const j = await res.json().catch(() => ({}));
    if (!res.ok) return setState({ busy: false, error: j.error || 'Nu s-a putut salva.', ok: '' });
    setState({ busy: false, error: '', ok: 'Salvat.' });
  }

  return (
    <form className="adm-card" onSubmit={onSubmit}>
      <h2 className="adm-h2">Pagina clientului</h2>
      <p className="adm-muted adm-lead">Datele de plată și textul contractului, așa cum le vede clientul. Fără IBAN, clientul citește că îi trimiteți datele pe WhatsApp.</p>
      <div className="adm-grid">
        <label className="field">
          <span>Beneficiar</span>
          <input value={f.beneficiary} maxLength={120} onChange={set('beneficiary')} placeholder="ex. SOUND MASTERS EVENTS SRL" />
        </label>
        <label className="field">
          <span>IBAN</span>
          <input value={f.iban} maxLength={42} onChange={set('iban')} autoComplete="off" spellCheck={false} />
        </label>
        <label className="field">
          <span>Banca</span>
          <input value={f.bank} maxLength={80} onChange={set('bank')} />
        </label>
        <label className="field">
          <span>Avansul (30%) se plătește în (zile de la confirmare)</span>
          <input type="number" min={0} max={120} value={f.advanceDays} onChange={set('advanceDays')} required />
        </label>
        <label className="field">
          <span>Restul se plătește cu (zile înainte de eveniment, 0 = în ziua lui)</span>
          <input type="number" min={0} max={120} value={f.balanceDays} onChange={set('balanceDays')} required />
        </label>
        <label className="field field--wide">
          <span>Termenii contractului</span>
          <textarea rows={8} maxLength={20000} value={f.terms} onChange={set('terms')} placeholder="Textul contractului, pe care clientul îl vede pe pagina lui. Lasă-l citit de un avocat." />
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
