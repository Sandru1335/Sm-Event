'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { fmtEur, toEuro } from '@/lib/money';
import useBase from './useBase';

const day = (iso) => new Date(iso).toLocaleDateString('ro-RO');

// Contractul, pe fișa evenimentului: semnat, avansul, restul. Fiecare bifă se salvează pe loc.
// Nu se anulează de aici: pui evenimentul pe „Anulat” și se anulează și contractul.
export default function ContractControls({ contract: initial, children }) {
  const router = useRouter();
  const base = useBase();
  const [c, setC] = useState(initial);
  const [advance, setAdvance] = useState(toEuro(initial.advance));
  const [state, setState] = useState({ busy: false, error: '', ok: '' });
  const off = initial.status === 'anulat';

  async function update(body) {
    setState({ busy: true, error: '', ok: '' });
    const res = await fetch(`/api/boss/contracts/${c.id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const j = await res.json().catch(() => ({}));
    if (!res.ok) return setState({ busy: false, error: j.error || 'Nu s-a putut salva.', ok: '' });
    setC(j.contract);
    setAdvance(toEuro(j.contract.advance));
    setState({ busy: false, error: '', ok: 'Salvat.' });
    router.refresh();
  }

  return (
    <section className="adm-card">
      <div className="adm-offer__top">
        <h2 className="adm-h2">Contract {c.code}</h2>
        {off && <span className="adm-tag adm-tag--off">anulat</span>}
      </div>
      <ul className="adm-steps">
        <li>
          <label className="adm-check">
            <input type="checkbox" checked={c.status === 'semnat'} disabled={off || state.busy} onChange={(e) => update({ status: e.target.checked ? 'semnat' : 'in_asteptare' })} />
            Semnat{c.signedAt && ` online de ${c.signedName}, ${day(c.signedAt)}`}
          </label>
        </li>
        {c.advance > 0 && (
          <li>
            <label className="adm-check">
              <input type="checkbox" checked={c.advancePaid} disabled={off || state.busy} onChange={(e) => update({ advancePaid: e.target.checked })} />
              Avans încasat{c.advancePaid && c.advancePaidAt && `, ${day(c.advancePaidAt)}`}
            </label>
            <strong>{fmtEur(c.advance)}</strong>
          </li>
        )}
        {c.total > c.advance && (
          <li>
            <label className="adm-check">
              <input type="checkbox" checked={c.balancePaid} disabled={off || state.busy} onChange={(e) => update({ balancePaid: e.target.checked })} />
              {c.advance ? 'Rest încasat' : 'Încasat'}
              {c.balancePaid && c.balancePaidAt && `, ${day(c.balancePaidAt)}`}
            </label>
            <strong>{fmtEur(c.total - c.advance)}</strong>
          </li>
        )}
      </ul>
      {!c.advancePaid && !off && (
        <label className="field">
          <span>Alt avans (€), dacă v-ați înțeles altfel</span>
          <input
            type="number"
            min={0}
            step="0.01"
            inputMode="decimal"
            value={advance}
            onChange={(e) => setAdvance(e.target.value)}
            onBlur={() => advance !== toEuro(c.advance) && update({ advance })}
          />
        </label>
      )}
      {c.notes && <p className="adm-muted adm-small adm-section">{c.notes}</p>}
      <div className="adm-foot">
        <div className="adm-foot__l" role="status">
          {state.error && <span className="adm-error">{state.error}</span>}
          {state.ok && <span className="adm-ok">{state.ok}</span>}
        </div>
        <div className="adm-foot__r">
          <Link className="btn btn--small btn--ghost" href={`${base}/contracte/${c.id}`}>
            De printat
          </Link>
          {children}
        </div>
      </div>
    </section>
  );
}
