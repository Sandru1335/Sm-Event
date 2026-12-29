'use client';

// Întrebarea „Sigur?” a panoului: o fereastră mică în pagină, nu cea a browserului.
// await confirm({ title, body, confirmLabel, cancelLabel, danger }) → true / false.
// Butoanele spun ce se întâmplă („Șterge evenimentul” / „Îl păstrez”), nu „Da” și „Nu”.
// `danger`: nu se poate reface, deci focusul pornește pe varianta sigură. Fără `cancelLabel` e doar un anunț.

import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import './Confirm.css';

const Ctx = createContext(null);

export function ConfirmProvider({ children }) {
  const [ask, setAsk] = useState(null);
  const resolver = useRef(null);
  const dialog = useRef(null);
  const ok = useRef(null);
  const no = useRef(null);

  const confirm = useCallback(
    (q) =>
      new Promise((resolve) => {
        resolver.current?.(false);
        resolver.current = resolve;
        setAsk(q);
      }),
    [],
  );
  const answer = (v) => {
    resolver.current?.(v);
    resolver.current = null;
    setAsk(null);
  };

  // showModal ține tastatura și cititorul de ecran înăuntru, iar restul paginii nu mai răspunde la clicuri.
  useEffect(() => {
    if (!ask) return;
    if (!dialog.current.open) dialog.current.showModal();
    ((ask.danger && no.current) || ok.current)?.focus();
  }, [ask]);

  return (
    <Ctx.Provider value={confirm}>
      {children}
      {ask && (
        <dialog
          ref={dialog}
          className="sm-confirm"
          role="alertdialog"
          aria-label={ask.title}
          onCancel={(e) => {
            e.preventDefault();
            answer(false);
          }}
          onKeyDown={(e) => e.key === 'Escape' && e.stopPropagation()}
        >
          <p className="sm-confirm__title">{ask.title}</p>
          {ask.body && <div className="sm-confirm__body">{ask.body}</div>}
          <div className="sm-confirm__row">
            {ask.cancelLabel && (
              <button ref={no} type="button" className="btn btn--small btn--ghost" onClick={() => answer(false)}>
                {ask.cancelLabel}
              </button>
            )}
            <button ref={ok} type="button" className="btn btn--small" onClick={() => answer(true)}>
              {ask.confirmLabel}
            </button>
          </div>
        </dialog>
      )}
    </Ctx.Provider>
  );
}

export const useConfirm = () => useContext(Ctx) || (async () => true);
