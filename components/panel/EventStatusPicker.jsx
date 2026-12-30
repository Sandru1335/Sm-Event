'use client';

import { useState } from 'react';
import useRefresh from './useRefresh';
import { EVENT_STATUSES, EVENT_STATUS_LABEL, shownStatus, teamMayMove } from '@/lib/status';
import { useConfirm } from './Confirm';
import { contractPrompt } from './contractPrompt';
import { hasUnsaved } from './UnsavedGuard';
import { api } from '@/lib/api';

// Statusul evenimentului: draft (început), neconfirmat (până se confirmă), confirmat, terminat (singur, după dată), anulat.
// Se salvează pe loc. Dacă are o ofertă salvată (`offer`), „Confirmat” face și contractul, deci întreabă înainte.
// Confirmă doar boss-ul: echipa alege între Draft, Neconfirmat și Anulat, iar un eveniment confirmat îl vede fără să-l schimbe.
// `missing`: ce lipsește. Un eveniment confirmat din care lipsește ceva e portocaliu, „Informație incompletă”.
// Cu oferta începută și nesalvată nu confirmă: ar ieși un eveniment fără contract.
// Cu contract (`contract`: codul lui), „Anulat” îl anulează și pe el, deci întreabă și atunci.
// `compact`: o listă mică colorată, pentru rândurile din Evenimente. Altfel butoane, pe fișă.
export default function EventStatusPicker({ eventId, title = '', status, offer = null, contract = '', missing = [], boss = false, compact = false }) {
  const refresh = useRefresh();
  const confirm = useConfirm();
  const [value, setValue] = useState(status);
  const [seen, setSeen] = useState(status);
  const [state, setState] = useState({ busy: false, error: '', ok: '' });
  // Statusul s-a schimbat în altă parte (ex. din fila Ofertă): îl urmează.
  if (seen !== status) {
    setSeen(status);
    setValue(status);
  }

  const look = shownStatus(value, missing);
  const options = EVENT_STATUSES.filter((k) => k === value || (boss ? k !== 'draft' || !contract : teamMayMove(value, k, Boolean(contract))));

  function ask(next) {
    if (next === 'confirmat' && !compact && hasUnsaved('oferta')) {
      return confirm({
        title: 'Salvează întâi ce ai schimbat',
        body: <p>Contractul se face din oferta salvată, deci schimbările de acum n-ar intra în el.</p>,
        confirmLabel: 'Am înțeles',
      }).then(() => false);
    }
    if (next === 'confirmat' && offer) return confirm(contractPrompt(offer));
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
    refresh();
  }

  const note = (
    <em className={`adm-small ${state.error ? 'adm-error' : 'adm-ok'}`} role="status">
      {state.error || state.ok}
    </em>
  );

  if (options.length === 1) {
    return (
      <span className="adm-evstatus">
        <span className={`adm-st adm-st--${look}`}>{EVENT_STATUS_LABEL[look]}</span>
      </span>
    );
  }
  if (compact) {
    return (
      <span className="adm-evstatus">
        <select className={`adm-stselect adm-st--${look}`} value={value} disabled={state.busy} onChange={(e) => change(e.target.value)} aria-label={`Status: ${title}`}>
          {options.map((k) => (
            <option key={k} value={k}>
              {EVENT_STATUS_LABEL[k]}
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
        {options.map((k) => (
          <button key={k} type="button" role="radio" aria-checked={value === k} className={`adm-seg__opt adm-st--${k === value ? look : k}`} disabled={state.busy} onClick={() => change(k)}>
            {EVENT_STATUS_LABEL[k]}
          </button>
        ))}
      </div>
      {(state.error || state.ok) && note}
    </div>
  );
}
