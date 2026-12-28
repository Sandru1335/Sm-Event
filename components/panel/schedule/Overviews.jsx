'use client';

// Vederea Lună, ca la clinică (src/features/scheduling/Overviews.tsx): fiecare zi își arată primele evenimente,
// „+N” deschide toată ziua într-o listă mică. Un eveniment își deschide detaliile, numărul zilei deschide ziua.
// Clic pe locul gol al unei zile: evenimentul nou, direct. Tras peste mai multe zile: o perioadă (la echipă, „Nu pot”).
// În plus: cine nu poate în ziua aceea și, cu „Cine e liber” pornit, cine e liber.

import { useEffect, useMemo, useState } from 'react';
import { rangeFor, daysBetween } from '@/lib/calendar';
import { anchorFrom } from './PopoverShell';
import { hm } from './model';

const WEEKDAYS = ['lun.', 'mar.', 'mie.', 'joi', 'vin.', 'sâm.', 'dum.'];

// Un eveniment pe un rând mic: ora, punctul cu culoarea statusului, titlul.
export function VisitLine({ item, color, onClick }) {
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        onClick(e);
      }}
      className={`sch-line${item.status === 'anulat' ? ' is-anulat' : ''}${item.meeting ? ' sch-line--meet' : ''}`}
      title={item.title}
    >
      <span className="sch-dot" style={{ background: color }} />
      {!item.allDay && <span className="sch-time">{hm(item.start)}</span>}
      <span className="sch-name">{item.title}</span>
    </button>
  );
}

export function MonthOverview({ day, today, itemsByDay, offByDay, colorOf, names, freeOn, onOpenDay, onOpenItem, onShowMore, onPickDays, onOpenOff, myId }) {
  // Apeși pe o zi (sau ții apăsat și tragi peste altele): onPickDays(de la, până la).
  const [sel, setSel] = useState(null);
  useEffect(() => {
    if (!sel) return;
    const up = () => setSel((cur) => (cur ? { ...cur, done: true } : cur));
    window.addEventListener('pointerup', up);
    return () => window.removeEventListener('pointerup', up);
  }, [sel]);
  useEffect(() => {
    if (!sel?.done) return;
    const [a, b] = sel.a <= sel.b ? [sel.a, sel.b] : [sel.b, sel.a];
    setSel(null);
    if (a < today) return a === b ? onOpenDay(a) : undefined;
    onPickDays(a, b, sel.anchor);
  }, [sel, today, onPickDays, onOpenDay]);
  const inSel = (d) => sel && d >= (sel.a <= sel.b ? sel.a : sel.b) && d <= (sel.a <= sel.b ? sel.b : sel.a);

  const days = useMemo(() => {
    const { from, to } = rangeFor('luna', day);
    return daysBetween(from, to);
  }, [day]);
  const weeks = days.length / 7;

  return (
    <div className="sch-monthwrap">
      <div className="sch-month__wds">
        {WEEKDAYS.map((w) => (
          <span key={w}>{w}</span>
        ))}
      </div>
      <div className="sch-month" style={{ gridTemplateRows: `repeat(${weeks}, minmax(6.5rem, 1fr))` }}>
        {days.map((d, i) => {
          const list = itemsByDay[d] || [];
          const off = offByDay[d] || [];
          const inMonth = d.slice(0, 7) === day.slice(0, 7);
          const total = list.length + off.length;
          const shown = total > 4 ? list.slice(0, 3) : list;
          const more = list.length - shown.length;
          const free = freeOn ? freeOn(d) : null;
          return (
            <div
              key={d}
              className={`sch-cell${inMonth ? '' : ' is-out'}${d < today ? ' is-past' : ''}${i % 7 === 6 ? ' is-last' : ''}${i >= days.length - 7 ? ' is-bottom' : ''}${inSel(d) ? ' is-sel' : ''}`}
              onPointerDown={(e) => {
                if (e.button !== 0 || e.target.closest('button')) return;
                e.preventDefault();
                setSel({ a: d, b: d, anchor: anchorFrom(e) });
              }}
              onPointerEnter={() => sel && !sel.done && setSel({ ...sel, b: d })}
            >
              <button
                type="button"
                className={`sch-n${d === today ? ' is-today' : ''}`}
                onClick={(e) => {
                  e.stopPropagation();
                  onOpenDay(d);
                }}
                title="Deschide ziua"
              >
                {Number(d.slice(8))}
              </button>
              <div className="sch-items">
                {shown.map((it) => (
                  <VisitLine key={it.id} item={it} color={colorOf(it)} onClick={(e) => onOpenItem(it, anchorFrom(e))} />
                ))}
                {more > 0 && (
                  <button
                    type="button"
                    className="sch-more"
                    onClick={(e) => {
                      e.stopPropagation();
                      onShowMore(d, anchorFrom(e));
                    }}
                  >
                    +{more} {more === 1 ? 'eveniment' : 'evenimente'}
                  </button>
                )}
                {total <= 4 &&
                  off.map((o) => (
                    <button
                      key={o.id}
                      type="button"
                      className={`sch-off${o.slug === myId ? ' is-mine' : ''}`}
                      title={o.note ? `${names[o.slug]}: ${o.note}` : undefined}
                      onClick={(e) => {
                        e.stopPropagation();
                        onOpenOff(o, anchorFrom(e));
                      }}
                    >
                      <span className="sch-dot sch-dot--ring" style={{ borderColor: colorOf({ resourceId: [o.slug] }) }} />
                      {names[o.slug]} nu poate
                    </button>
                  ))}
              </div>
              {free && (
                <span className={`sch-free${free.length ? '' : ' is-none'}`} title={free.map((s) => names[s]).join(', ')}>
                  {free.length ? `Liberi: ${free.map((s) => names[s]).join(', ')}` : 'Nimeni liber'}
                </span>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
