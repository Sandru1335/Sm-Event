'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

// Amortizarea: prețul fiecărei bucăți se împarte la ani × evenimente pe an.
export default function DepreciationSettings({ years, eventsPerYear }) {
  const router = useRouter();
  const [state, setState] = useState({ busy: false, error: '', ok: '' });

  async function onSubmit(e) {
    e.preventDefault();
    setState({ busy: true, error: '', ok: '' });
    const data = Object.fromEntries(new FormData(e.currentTarget));
    const res = await fetch('/api/boss/depreciation', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    const j = await res.json().catch(() => ({}));
    if (!res.ok) return setState({ busy: false, error: j.error || 'Nu s-a putut salva.', ok: '' });
    setState({ busy: false, error: '', ok: 'Salvat. Se aplică la evenimentele pe care le treci de acum la „terminat”.' });
    router.refresh();
  }

  return (
    <form className="adm-card adm-section" onSubmit={onSubmit}>
      <h2 className="adm-h2">Amortizare</h2>
      <p className="adm-muted adm-small adm-lead">
        Fiecare bucată dusă la un eveniment costă prețul ei de achiziție împărțit la ani × evenimente pe an. Exemplu: un moving head de 1.000 €, pe 5 ani și 50 de evenimente pe an, costă 4 € pe eveniment. Suma se scade când treci evenimentul la „terminat” și se oprește când echipamentul s-a amortizat complet.
      </p>
      <div className="adm-grid">
        <label className="field">
          <span>În câți ani</span>
          <input name="years" type="number" min={1} max={20} required defaultValue={years} />
        </label>
        <label className="field">
          <span>Cam câte evenimente pe an</span>
          <input name="eventsPerYear" type="number" min={1} max={500} required defaultValue={eventsPerYear} />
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
