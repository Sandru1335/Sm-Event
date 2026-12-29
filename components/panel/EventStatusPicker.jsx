'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { fmtEur, ADVANCE_PERCENT } from '@/lib/money';
import { useConfirm } from './Confirm';
import { hasUnsaved } from './UnsavedGuard';
import { api } from '@/lib/api';

const OPTIONS = [
  ['neconfirmat', 'Neconfirmat'],
  ['confirmat', 'Confirmat'],
  ['terminat', 'Terminat'],
  ['anulat', 'Anulat'],
];

// Statusul evenimentului: neconfirmat (până se confirmă), confirmat, terminat (singur, după dată), anulat.
// Se salvează pe loc. Dacă are o ofertă salvată (`offer`), „Confirmat” face și contractul, deci întreabă înainte.
// Cu oferta începută și nesalvată nu confirmă: ar ieși un eveniment fără contract.
// Cu contract (`contract`: codul lui), „Anulat” îl anulează și pe el, deci întreabă și atunci.
// `compact`: o listă mică colorată, pentru rândurile din Evenimente. Altfel butoane, pe fișă.
export default function EventStatusPicker({ eventId, title = '', status, offer = null, contract = '', compact = false }) {
  const router = useRouter();
  const confirm = useConfirm();
  const [value, setValue] = useState(status);
  const [seen, setSeen] = useState(status);
  const [state, setState] = useState({ busy: false, error: '', ok: '' });
  // Statusul s-a schimbat în altă parte (ex. din fila Ofertă): îl urmează.
  if (seen !== status) {
    setSeen(status);
    setValue(status);
  }

  function ask(next) {
    if (next === 'confirmat' && !compact && hasUnsaved('oferta')) {
      return confirm({
        title: 'Salvează întâi ce ai schimbat',
        body: <p>Contractul se face din oferta salvată, deci schimbările de acum n-ar intra în el.</p>,
        confirmLabel: 'Am înțeles',
      }).then(() => false);
    }
    if (next === 'confirmat' && offer) {
      return confirm({
        title: 'Confirmi evenimentul?',
        body: (
          <p>
            Din oferta de {fmtEur(offer.total)} se face contractul, cu avans de {ADVANCE_PERCENT}% ({fmtEur(offer.advance)}). Oferta o mai poți schimba până când contractul e semnat sau avansul e încasat.
          </p>
        ),
        confirmLabel: 'Confirmă și fă contractul',
        cancelLabel: 'Renunță',
      });
    }
    if (next === 'anulat' && contract) {
      return confirm({
        title: `Anulezi ${title ? `„${title}”` : 'evenimentul'}?`,
        body: <p>Se anulează și contractul {contract}. Dacă se reia, schimbi statusul înapoi și revine și contractul.</p>,
        confirmLabel: 'Anulează evenimentul',
        cancelLabel: 'Îl las așa',
        danger: true,
      });
    }
    return true;
  }

  async function change(next) {
    if (next === value || !(await ask(next))) return;
    const before = value;
    setValue(next);
    setState({ busy: true, error: '', ok: '' });
    const j = await api(`/api/boss/events/${eventId}`, 'PATCH', { status: next });
    if (j.error) {
      setValue(before);
      return setState({ busy: false, error: j.error, ok: '' });
    }
    setState({ busy: false, error: '', ok: j.contract ? `Contractul ${j.contract} e gata.` : '' });
    router.refresh();
  }

  const note = (
    <em className={`adm-small ${state.error ? 'adm-error' : 'adm-ok'}`} role="status">
      {state.error || state.ok}
    </em>
  );

  if (compact) {
    return (
      <span className="adm-evstatus">
        <select className={`adm-stselect adm-st--${value}`} value={value} disabled={state.busy} onChange={(e) => change(e.target.value)} aria-label={`Status: ${title}`}>
          {OPTIONS.map(([k, l]) => (
            <option key={k} value={k}>
              {l}
            </option>
          ))}
        </select>
        {(state.error || state.ok) && note}
      </span>
    );
  }
  return (
    <div className="adm-status">
      <div className="adm-seg" role="radiogroup" aria-label="Statusul evenimentului">
        {OPTIONS.map(([k, l]) => (
          <button key={k} type="button" role="radio" aria-checked={value === k} className={`adm-seg__opt adm-st--${k}`} disabled={state.busy} onClick={() => change(k)}>
            {l}
          </button>
        ))}
      </div>
      {(state.error || state.ok) && note}
    </div>
  );
}
