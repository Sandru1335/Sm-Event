'use client';

// Titlul cu data din bară, ca la clinică (src/features/scheduling/DateJump.tsx): un clic deschide o lună mică,
// zilele mai pline au mai multe puncte. În plus față de clinică: apeși pe „decembrie 2026” și alegi luna și anul,
// cu săgeți pentru an, ca să ajungi repede la 2027, 2028.

import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { rangeFor, daysBetween, addDays, addMonths, monthStart, rangeLabel, fmtDayLong } from '@/lib/calendar';

const WEEKDAYS = ['L', 'Ma', 'Mi', 'J', 'V', 'S', 'D'];
const MONTHS = ['ian.', 'feb.', 'mar.', 'apr.', 'mai', 'iun.', 'iul.', 'aug.', 'sept.', 'oct.', 'nov.', 'dec.'];

export default function DateJump({ label, day, today, busy, onPick, people }) {
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState('days');
  const [month, setMonth] = useState(monthStart(day));
  const [pos, setPos] = useState(null);
  const buttonRef = useRef(null);
  const panelRef = useRef(null);

  // Câte evenimente are fiecare zi, doar pentru oamenii aleși (null = toți).
  const count = (d) => {
    const b = busy?.[d];
    if (!b) return 0;
    if (!people) return b.n;
    return b.by.some((s) => people.includes(s)) ? b.n : 0;
  };
  const days = useMemo(() => {
    const { from } = rangeFor('luna', month);
    return daysBetween(from, addDays(from, 41));
  }, [month]);
  const busiest = Math.max(1, ...days.map(count));

  function openPanel() {
    const rect = buttonRef.current?.getBoundingClientRect();
    if (!rect) return;
    setMonth(monthStart(day));
    setMode('days');
    setPos({ left: Math.min(rect.left, window.innerWidth - 308), top: rect.bottom + 6 });
    setOpen(true);
  }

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

  const pick = (d) => {
    onPick(d);
    setOpen(false);
  };
  const year = Number(month.slice(0, 4));

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        className="sch-title"
        onClick={() => (open ? setOpen(false) : openPanel())}
        aria-haspopup="dialog"
        aria-expanded={open}
      >
        <span>{label}</span>
        <span className={`sch-title__chev${open ? ' is-open' : ''}`} aria-hidden="true">
          ▾
        </span>
      </button>
      {open &&
        pos &&
        createPortal(
          <div ref={panelRef} role="dialog" aria-label="Sari la o zi" className="jump-panel" style={{ left: Math.max(8, pos.left), top: pos.top }}>
            <div className="jump-panel__head">
              <button
                type="button"
                className="jump-panel__cap"
                onClick={() => setMode(mode === 'days' ? 'months' : 'days')}
                aria-expanded={mode === 'months'}
                title="Alege luna și anul"
              >
                {mode === 'days' ? rangeLabel('luna', month) : year} <span aria-hidden="true">▾</span>
              </button>
              <div className="jump-panel__nav">
                <button
                  type="button"
                  aria-label={mode === 'days' ? 'Luna anterioară' : 'Anul anterior'}
                  onClick={() => setMonth(addMonths(month, mode === 'days' ? -1 : -12))}
                >
                  ‹
                </button>
                <button
                  type="button"
                  aria-label={mode === 'days' ? 'Luna următoare' : 'Anul următor'}
                  onClick={() => setMonth(addMonths(month, mode === 'days' ? 1 : 12))}
                >
                  ›
                </button>
              </div>
            </div>

            {mode === 'months' ? (
              <div className="jump-months">
                {MONTHS.map((m, i) => {
                  const first = `${year}-${String(i + 1).padStart(2, '0')}-01`;
                  const isNow = first.slice(0, 7) === today.slice(0, 7);
                  const isPicked = first.slice(0, 7) === day.slice(0, 7);
                  return (
                    <button
                      key={m}
                      type="button"
                      className={`jump-months__m${isNow ? ' is-today' : ''}${isPicked ? ' is-picked' : ''}`}
                      onClick={() => {
                        setMonth(first);
                        setMode('days');
                      }}
                    >
                      {m}
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="jump">
                {WEEKDAYS.map((w) => (
                  <span key={w} className="jump__wd">
                    {w}
                  </span>
                ))}
                {days.map((d) => {
                  const n = count(d);
                  const dots = n === 0 ? 0 : Math.max(1, Math.round((n / busiest) * 3));
                  return (
                    <button
                      key={d}
                      type="button"
                      onClick={() => pick(d)}
                      aria-label={`${fmtDayLong(d)}${n ? `, ${n} ${n === 1 ? 'eveniment' : 'evenimente'}` : ''}`}
                      className={`jump__day${d.slice(0, 7) === month.slice(0, 7) ? '' : ' is-out'}${d === day ? ' is-picked' : ''}${d === today ? ' is-today' : ''}`}
                    >
                      <span>{Number(d.slice(8))}</span>
                      <i>
                        {Array.from({ length: dots }, (_, i) => (
                          <b key={i} />
                        ))}
                      </i>
                    </button>
                  );
                })}
              </div>
            )}
            <div className="jump-panel__foot">
              <button type="button" className="adm-link adm-small" onClick={() => pick(today)}>
                Astăzi
              </button>
            </div>
          </div>,
          document.body
        )}
    </>
  );
}
