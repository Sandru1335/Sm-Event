'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { fmtEur, ADVANCE_PERCENT } from '@/lib/money';
import { ConfirmProvider, useConfirm } from './schedule/Confirm';

const OPTIONS = [
  ['neconfirmat', 'Neconfirmat'],
  ['confirmat', 'Confirmat'],
  ['terminat', 'Terminat'],
  ['anulat', 'Anulat'],
];

// Statusul evenimentului: neconfirmat (până se confirmă), confirmat, terminat (singur, după dată), anulat.
// Se salvează pe loc. Dacă are o ofertă salvată (`offer`), „Confirmat” face și contractul, deci întreabă înainte.
// `compact`: o listă mică colorată, pentru rândurile din Evenimente. Altfel butoane, pe fișă.
export default function EventStatusPicker(props) {
  return (
    <ConfirmProvider>
      <Picker {...props} />
    </ConfirmProvider>
  );
}

function Picker({ eventId, status, offer = null, compact = false }) {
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

  async function change(next) {
    if (next === value) return;
    if (next === 'confirmat' && offer) {
      const yes = await confirm({
        title: 'Confirmi evenimentul?',
        body: (
          <p>
            Oferta de {fmtEur(offer.total)} devine contract, cu avans de {ADVANCE_PERCENT}% ({fmtEur(offer.advance)}). După asta nu se mai poate schimba.
          </p>
        ),
        confirmLabel: 'Confirmă',
        cancelLabel: 'Renunță',
      });
      if (!yes) return;
    }
    const before = value;
    setValue(next);
    setState({ busy: true, error: '', ok: '' });
    const res = await fetch(`/api/boss/events/${eventId}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ status: next }) });
    const j = await res.json().catch(() => ({}));
    if (!res.ok) {
      setValue(before);
      return setState({ busy: false, error: j.error || 'Nu s-a putut salva.', ok: '' });
    }
    setState({ busy: false, error: '', ok: j.contract ? `Contractul ${j.contract} e gata.` : '' });
    router.refresh();
  }

  const note = (state.error || state.ok) && <em className={`adm-small ${state.error ? 'adm-error' : 'adm-ok'}`}>{state.error || state.ok}</em>;

  if (compact) {
    return (
      <span className="adm-evstatus">
        <select className={`adm-stselect adm-st--${value}`} value={value} disabled={state.busy} onChange={(e) => change(e.target.value)} aria-label="Status">
          {OPTIONS.map(([k, l]) => (
            <option key={k} value={k}>
              {l}
            </option>
          ))}
        </select>
        {note}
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
      {note}
    </div>
  );
}
