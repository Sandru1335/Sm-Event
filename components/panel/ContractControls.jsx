'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { fmtEur, toEuro } from '@/lib/money';
import { fmtDayShort, todayInRomania } from '@/lib/dates';
import useBase from './useBase';
import useSave from './useSave';
import FormFoot from './FormFoot';

const day = (iso) => fmtDayShort(todayInRomania(new Date(iso)));

// Contractul, pe fișa evenimentului: semnat, avansul, restul. Fiecare bifă se salvează pe loc.
// Nu se anulează de aici: pui evenimentul pe „Anulat” și se anulează și contractul.
// `due`: termenele, aceleași pe care le vede clientul ({ avans, rest }).
export default function ContractControls({ contract, due = {}, children }) {
  const router = useRouter();
  const base = useBase();
  const [advance, setAdvance] = useState(null); // null: câmpul e închis
  const { state, save } = useSave();
  // Bifa se vede imediat; dacă nu s-a salvat, revine.
  const [patch, setPatch] = useState({});
  useEffect(() => setPatch({}), [contract]);
  const c = { ...contract, ...patch };
  const off = c.status === 'anulat';

  async function update(body, now = {}) {
    setPatch(now);
    const j = await save(`/api/boss/contracts/${c.id}`, 'PATCH', body);
    setPatch(j ? j.contract : {});
    if (!j) return;
    setAdvance(null);
    router.refresh();
  }
  const check = (key, on, label, amount, value) => (
    <li key={key}>
      <label className="adm-check">
        <input type="checkbox" checked={on} disabled={off || state.busy} onChange={(e) => update(value(e.target.checked), value(e.target.checked))} />
        <span>
          {label}
          {!on && !off && due[key] && <span className="adm-muted">, până {fmtDayShort(due[key])}</span>}
        </span>
      </label>
      {amount !== undefined && <strong>{fmtEur(amount)}</strong>}
    </li>
  );

  return (
    <section className="adm-card">
      <div className="adm-offer__top">
        <h2 className="adm-h2">Contract {c.code}</h2>
        {off && <span className="adm-tag adm-tag--off">anulat</span>}
      </div>
      <ul className="adm-steps">
        {check('semnat', c.status === 'semnat', `Semnat${c.signedAt ? ` online de ${c.signedName}, ${day(c.signedAt)}` : ''}`, undefined, (on) => ({ status: on ? 'semnat' : 'in_asteptare' }))}
        {c.advance > 0 && check('avans', c.advancePaid, `Avans încasat${c.advancePaidAt ? `, ${day(c.advancePaidAt)}` : ''}`, c.advance, (on) => ({ advancePaid: on }))}
        {c.total > c.advance && check('rest', c.balancePaid, `${c.advance ? 'Rest încasat' : 'Încasat'}${c.balancePaidAt ? `, ${day(c.balancePaidAt)}` : ''}`, c.total - c.advance, (on) => ({ balancePaid: on }))}
      </ul>
      {!c.advancePaid && !off && advance === null && (
        <button type="button" className="adm-link adm-small" onClick={() => setAdvance(toEuro(c.advance))}>
          V-ați înțeles la alt avans?
        </button>
      )}
      {advance !== null && (
        <form
          className="adm-inline"
          onSubmit={(e) => {
            e.preventDefault();
            update({ advance });
          }}
        >
          <label className="field">
            <span>Avans (€)</span>
            <input type="number" min={0} step="0.01" inputMode="decimal" required autoFocus value={advance} onChange={(e) => setAdvance(e.target.value)} />
          </label>
          <button type="button" className="adm-link" onClick={() => setAdvance(null)}>
            Renunță
          </button>
          <button type="submit" className="btn btn--small btn--ghost" disabled={state.busy}>
            Salvează avansul
          </button>
        </form>
      )}
      {c.notes && <p className="adm-muted adm-small adm-section">{c.notes}</p>}
      <FormFoot state={state}>
        <Link className="btn btn--small btn--ghost" href={`${base}/contracte/${c.id}`}>
          De printat
        </Link>
        {children}
      </FormFoot>
    </section>
  );
}
