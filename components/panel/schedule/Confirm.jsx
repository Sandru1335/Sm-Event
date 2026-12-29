'use client';

// Întrebarea „Sigur?” a calendarului, ca la clinică (useConfirm): o fereastră mică în pagină, nu cea a browserului.
// await confirm({ title, body, confirmLabel, cancelLabel }) → true / false.

import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';

const Ctx = createContext(null);

export function ConfirmProvider({ children }) {
  const [ask, setAsk] = useState(null);
  const resolver = useRef(null);
  const okRef = useRef(null);

  const confirm = useCallback(
    (q) =>
      new Promise((resolve) => {
        resolver.current = resolve;
        setAsk(typeof q === 'string' ? { title: q } : q);
      }),
    [],
  );
  const answer = (v) => {
    resolver.current?.(v);
    resolver.current = null;
    setAsk(null);
  };

  useEffect(() => {
    if (!ask) return;
    okRef.current?.focus();
    const onKey = (e) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        answer(false);
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [ask]);

  return (
    <Ctx.Provider value={confirm}>
      {children}
      {ask && (
        <div className="sm-confirm" role="alertdialog" aria-modal="true" aria-label={ask.title}>
          <div className="sm-confirm__box">
            <p className="sm-confirm__title">{ask.title}</p>
            {ask.body && <div className="sm-confirm__body">{ask.body}</div>}
            <div className="sm-confirm__row">
              <button type="button" className="adm-link" onClick={() => answer(false)}>
                {ask.cancelLabel || 'Nu'}
              </button>
              <button ref={okRef} type="button" className="btn btn--small" onClick={() => answer(true)}>
                {ask.confirmLabel || 'Da'}
              </button>
            </div>
          </div>
        </div>
      )}
    </Ctx.Provider>
  );
}

export function useConfirm() {
  const ctx = useContext(Ctx);
  return ctx || (async (q) => window.confirm(typeof q === 'string' ? q : q.title));
}
