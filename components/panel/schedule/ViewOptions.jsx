'use client';

// Setările de afișare (src/features/scheduling/ViewOptions.tsx): înălțimea orelor, anulatele și ce înseamnă culorile.

import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { LEGEND } from './colors';

const DENSITIES = [
  ['compact', 'Compact'],
  ['normal', 'Normal'],
  ['large', 'Larg'],
];

export default function ViewOptions({ density, onDensity, showCancelled, onShowCancelled }) {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState(null);
  const buttonRef = useRef(null);
  const panelRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    function onPointer(e) {
      if (buttonRef.current?.contains(e.target) || panelRef.current?.contains(e.target)) return;
      setOpen(false);
    }
    function onKey(e) {
      if (e.key === 'Escape') setOpen(false);
    }
    document.addEventListener('pointerdown', onPointer, true);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onPointer, true);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        className="sch-icon"
        aria-label="Opțiuni de afișare"
        title="Afișare"
        aria-expanded={open}
        onClick={() => {
          const r = buttonRef.current?.getBoundingClientRect();
          if (r) setPos({ right: Math.max(8, window.innerWidth - r.right), top: r.bottom + 6 });
          setOpen((v) => !v);
        }}
      >
        <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
          <path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0" />
          <circle cx="16" cy="6" r="2" />
          <circle cx="10" cy="12" r="2" />
          <circle cx="18" cy="18" r="2" />
        </svg>
      </button>
      {open &&
        pos &&
        createPortal(
          <div ref={panelRef} role="dialog" aria-label="Opțiuni de afișare" className="jump-panel vo" style={{ right: pos.right, top: pos.top }}>
            <p className="vo__cap">Înălțimea orelor</p>
            <div className="vo__seg">
              {DENSITIES.map(([id, label]) => (
                <button key={id} type="button" aria-pressed={density === id} onClick={() => onDensity(id)}>
                  {label}
                </button>
              ))}
            </div>
            <label className="vo__check">
              <span>Arată evenimentele anulate</span>
              <input type="checkbox" checked={showCancelled} onChange={(e) => onShowCancelled(e.target.checked)} />
            </label>
            <p className="vo__cap">Culori</p>
            <ul className="vo__legend">
              {LEGEND.map((look) => (
                <li key={look.label}>
                  <span style={{ background: look.bg, borderLeft: `3px solid ${look.accent}`, boxShadow: look.outline ? `inset 0 0 0 1px ${look.accent}` : undefined }} />
                  {look.label}
                </li>
              ))}
            </ul>
            <p className="vo__note">În săptămâna cu mai mulți oameni, blocul ia culoarea omului.</p>
          </div>,
          document.body
        )}
    </>
  );
}
