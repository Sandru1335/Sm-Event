'use client';

// Fereastra mică a calendarului, luată de la clinică (src/features/scheduling/PopoverShell.tsx):
// se așază lângă blocul pe care ai apăsat (dreapta, altfel stânga, altfel dedesubt), urcă dacă ar ieși din ecran,
// se remăsoară când îi crește conținutul, ține butoanele mereu vizibile jos și pe telefon devine o foaie de jos.

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import Icon from '@/components/Icon';
import { useConfirm } from '../Confirm';

const MARGIN = 12;
const GAP = 8;

const toRect = (r) => ({ left: r.left, top: r.top, right: r.right, bottom: r.bottom, width: r.width, height: r.height });

export function rectOf(el) {
  return el ? toRect(el.getBoundingClientRect()) : undefined;
}

export function anchorFrom(e) {
  return { x: e.clientX, y: e.clientY, rect: rectOf(e.currentTarget) };
}

// Așezarea ca în Google Calendar. Când blocul e foarte lat (un singur om în vederea Zi), contează locul clicului.
export function placeBeside(anchor, width, height) {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const clamp = (v, lo, hi) => Math.min(Math.max(v, lo), Math.max(lo, hi));
  let r = anchor.rect ?? { left: anchor.x, right: anchor.x, top: anchor.y, bottom: anchor.y, width: 0, height: 0 };
  if (r.width > width * 1.6) {
    const x = clamp(anchor.x, r.left, r.right);
    r = { ...r, left: x - 1, right: x + 1, width: 2 };
  }
  let left;
  let top;
  let side;
  if (r.right + GAP + width <= vw - MARGIN) {
    left = r.right + GAP;
    side = 'right';
  } else if (r.left - GAP - width >= MARGIN) {
    left = r.left - GAP - width;
    side = 'left';
  } else {
    left = r.left + r.width / 2 - width / 2;
    side = 'below';
  }
  if (side === 'below') {
    if (r.bottom + GAP + height <= vh - MARGIN) top = r.bottom + GAP;
    else if (r.top - GAP - height >= MARGIN) {
      top = r.top - GAP - height;
      side = 'above';
    } else {
      top = (vh - height) / 2;
      side = 'center';
    }
  } else {
    top = r.top;
  }
  return { left: clamp(left, MARGIN, vw - MARGIN - width), top: clamp(top, MARGIN, vh - MARGIN - height), side };
}

const ORIGIN = { right: 'left top', left: 'right top', below: 'center top', above: 'center bottom', center: 'center center' };

export default function PopoverShell({ anchor, title, onClose, children, footer, width = 340, dirty = false, headerActions }) {
  const confirm = useConfirm();
  const ref = useRef(null);
  const [position, setPosition] = useState(null);
  const [narrow, setNarrow] = useState(false);
  const rectRef = useRef(anchor.rect ?? null);

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 639px)');
    const sync = () => setNarrow(mq.matches);
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);

  const place = useCallback(() => {
    const panel = ref.current;
    if (!panel) return;
    const w = Math.min(width, window.innerWidth - MARGIN * 2);
    setPosition(placeBeside({ x: anchor.x, y: anchor.y, rect: rectRef.current }, w, panel.offsetHeight));
  }, [anchor.x, anchor.y, width]);

  // Blocul se caută o dată (cel nou se desenează în același pas), apoi se așază, înainte să se vadă.
  useLayoutEffect(() => {
    if (anchor.selector) {
      const el = document.querySelector(anchor.selector);
      const box = el?.closest('.rbc-event') ?? el;
      const r = box?.getBoundingClientRect();
      rectRef.current = r && r.bottom > 0 && r.top < window.innerHeight ? toRect(r) : null;
    } else {
      rectRef.current = anchor.rect ?? null;
    }
    if (!narrow) place();
  }, [anchor.selector, anchor.rect, narrow, place]);

  useEffect(() => {
    if (narrow || !ref.current) return;
    const observer = new ResizeObserver(() => place());
    observer.observe(ref.current);
    window.addEventListener('resize', place);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', place);
    };
  }, [narrow, place]);

  const requestClose = useCallback(async () => {
    if (dirty && !(await confirm({ title: 'Renunți la ce ai completat?', confirmLabel: 'Renunță', cancelLabel: 'Continuă' }))) return;
    onClose();
  }, [dirty, confirm, onClose]);

  useEffect(() => {
    function onKey(e) {
      if (e.key !== 'Escape') return;
      if (document.querySelector('[role="listbox"], .sm-confirm')) return;
      e.preventDefault(); // altfel aceeași apăsare închide și întrebarea abia deschisă
      void requestClose();
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [requestClose]);

  // Tastatura intră în fereastră (pe calculator direct în primul câmp), iar la închidere se întoarce de unde a plecat.
  const shown = narrow || Boolean(position);
  useEffect(() => {
    if (!shown || !ref.current) return;
    const before = document.activeElement;
    const field = narrow ? null : ref.current.querySelector('input:not([type="hidden"]), select, textarea');
    (field || ref.current).focus({ preventScroll: true });
    return () => before?.isConnected && before.focus?.({ preventScroll: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shown]);

  const w = typeof window === 'undefined' ? width : Math.min(width, window.innerWidth - MARGIN * 2);
  return (
    <>
      <div className="pop__backdrop" onClick={() => void requestClose()} />
      <div
        ref={ref}
        role="dialog"
        tabIndex={-1}
        aria-label={typeof title === 'string' ? title : undefined}
        className={`pop${narrow ? ' pop--sheet' : ''}`}
        style={
          narrow
            ? undefined
            : {
                left: position?.left ?? anchor.x,
                top: position?.top ?? anchor.y,
                width: w,
                visibility: position ? 'visible' : 'hidden',
                transformOrigin: ORIGIN[position?.side ?? 'right'],
              }
        }
      >
        <div className="pop__head">
          <div className="pop__title">{title}</div>
          {headerActions && <div className="pop__actions">{headerActions}</div>}
          <button type="button" className="pop__close" onClick={() => void requestClose()} aria-label="Închide">
            <Icon name="x" />
          </button>
        </div>
        <div className="pop__body">{children}</div>
        {footer && <div className="pop__foot">{footer}</div>}
      </div>
    </>
  );
}
