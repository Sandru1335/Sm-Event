'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { fmtEur, toEuro } from '@/lib/money';

const CONTRACT_STATUS = [
  ['in_asteptare', 'În așteptare'],
  ['semnat', 'Semnat'],
  ['anulat', 'Anulat'],
];

async function patchContract(id, body) {
  const res = await fetch(`/api/boss/contracts/${id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const j = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(j.error || 'Nu s-a putut salva.');
  return j.contract;
}

// Starea contractului, avansul, restul și notițele, pe fișa evenimentului. Rezumatul de printat e pe pagina lui.
export default function ContractControls({ contract: initial }) {
  const router = useRouter();
  const [c, setC] = useState(initial);
  const [advance, setAdvance] = useState(toEuro(initial.advance));
  const [notes, setNotes] = useState(initial.notes);
  const [state, setState] = useState({ busy: false, error: '', ok: '' });

  async function update(body, ok = 'Salvat.') {
    setState({ busy: true, error: '', ok: '' });
    try {
      const next = await patchContract(c.id, body);
      setC(next);
      setAdvance(toEuro(next.advance));
      setNotes(next.notes);
      setState({ busy: false, error: '', ok });
      router.refresh();
    } catch (err) {
      setState({ busy: false, error: err.message, ok: '' });
    }
  }

  return (
    <section className="adm-card adm-section">
      <h2 className="adm-h2">Contract {c.code}</h2>
      <p className="adm-muted adm-small adm-lead">
        {c.signedAt
          ? `Acceptat de client pe pagina lui: ${c.signedName}, ${new Date(c.signedAt).toLocaleString('ro-RO', { timeZone: 'Europe/Bucharest', dateStyle: 'long', timeStyle: 'short' })}.`
          : 'Clientul nu l-a acceptat încă pe pagina lui. Dacă îl semnați pe hârtie, alege „Semnat”.'}
      </p>
      <div className="adm-grid">
        <label className="field">
          <span>Stare</span>
          <select value={c.status} disabled={state.busy} onChange={(e) => update({ status: e.target.value })}>
            {CONTRACT_STATUS.map(([k, l]) => (
              <option key={k} value={k}>
                {l}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>Avans (€)</span>
          <input type="number" min={0} step="0.01" inputMode="decimal" value={advance} onChange={(e) => setAdvance(e.target.value)} onBlur={() => advance !== toEuro(c.advance) && update({ advance })} />
        </label>
        <label className="adm-check">
          <input type="checkbox" checked={c.advancePaid} disabled={state.busy || !c.advance} onChange={(e) => update({ advancePaid: e.target.checked })} />
          Avans încasat{c.advancePaid && c.advancePaidAt ? ` (${new Date(c.advancePaidAt).toLocaleDateString('ro-RO')})` : ''}
        </label>
        {c.total > c.advance && (
          <label className="adm-check">
            <input type="checkbox" checked={c.balancePaid} disabled={state.busy} onChange={(e) => update({ balancePaid: e.target.checked })} />
            {c.advance ? 'Restul' : 'Plata'} încasat{c.advance ? '' : 'ă'} ({fmtEur(c.total - c.advance)})
            {c.balancePaid && c.balancePaidAt ? ` (${new Date(c.balancePaidAt).toLocaleDateString('ro-RO')})` : ''}
          </label>
        )}
        <label className="field field--wide">
          <span>Notițe interne</span>
          <textarea rows={2} maxLength={2000} value={notes} onChange={(e) => setNotes(e.target.value)} onBlur={() => notes !== c.notes && update({ notes })} />
        </label>
      </div>
      <div className="adm-row">
        <Link className="btn btn--small btn--ghost" href={`/boss/contracte/${c.id}`}>
          Rezumatul de printat
        </Link>
        {state.error && <span className="adm-error adm-small">{state.error}</span>}
        {state.ok && <span className="adm-ok adm-small">{state.ok}</span>}
      </div>
    </section>
  );
}
