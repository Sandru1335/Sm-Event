'use client';

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';

const MARGIN = 12;
const GAP = 8;

// Unde se așază fereastra: lângă ce ai apăsat (în dreapta, altfel în stânga, altfel dedesubt),
// împinsă în sus dacă ar ieși din ecran. Ca în Google Calendar.
function placeBeside(rect, width, height) {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const clamp = (v, lo, hi) => Math.min(Math.max(v, lo), Math.max(lo, hi));
  let left;
  let top = rect.top;
  if (rect.right + GAP + width <= vw - MARGIN) left = rect.right + GAP;
  else if (rect.left - GAP - width >= MARGIN) left = rect.left - GAP - width;
  else {
    left = rect.left + rect.width / 2 - width / 2;
    top = rect.bottom + GAP + height <= vh - MARGIN ? rect.bottom + GAP : rect.top - GAP - height;
  }
  return { left: clamp(left, MARGIN, vw - MARGIN - width), top: clamp(top, MARGIN, vh - MARGIN - height) };
}

// Fereastra mică a calendarului. Pe telefon devine o foaie care urcă de jos.
// Se închide cu Esc, cu clic în afara ei sau cu ×.
export default function Popover({ rect, title, onClose, children, footer, width = 340, accent }) {
  const ref = useRef(null);
  const [pos, setPos] = useState(null);
  const [narrow, setNarrow] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 639px)');
    const sync = () => setNarrow(mq.matches);
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);

  const place = useCallback(() => {
    if (!ref.current || !rect) return;
    const w = Math.min(width, window.innerWidth - MARGIN * 2);
    setPos(placeBeside(rect, w, ref.current.offsetHeight));
  }, [rect, width]);

  useLayoutEffect(() => {
    if (!narrow) place();
  }, [narrow, place]);

  useEffect(() => {
    if (narrow || !ref.current) return;
    const ro = new ResizeObserver(() => place());
    ro.observe(ref.current);
    window.addEventListener('resize', place);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', place);
    };
  }, [narrow, place]);

  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    // Focusul intră în fereastră, ca tastatura să ajungă la butoane.
    ref.current?.querySelector('a, button, input, select, textarea')?.focus({ preventScroll: true });
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const style = narrow
    ? undefined
    : { left: pos?.left ?? 0, top: pos?.top ?? 0, width: Math.min(width, typeof window === 'undefined' ? width : window.innerWidth - MARGIN * 2), visibility: pos ? 'visible' : 'hidden' };

  return (
    <>
      <div className="pop__backdrop" onClick={onClose} />
      <div ref={ref} role="dialog" aria-label={typeof title === 'string' ? title : undefined} className={`pop${narrow ? ' pop--sheet' : ''}`} style={style}>
        {accent && <span className="pop__accent" style={{ background: accent }} aria-hidden="true" />}
        <div className="pop__head">
          <div className="pop__title">{title}</div>
          <button type="button" className="pop__close" onClick={onClose} aria-label="Închide">
            ×
          </button>
        </div>
        <div className="pop__body">{children}</div>
        {footer && <div className="pop__foot">{footer}</div>}
      </div>
    </>
  );
}

export const rectOf = (el) => {
  const r = el.getBoundingClientRect();
  return { left: r.left, top: r.top, right: r.right, bottom: r.bottom, width: r.width, height: r.height };
};
