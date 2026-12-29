'use client';

// Vederea Lună, ca la clinică (src/features/scheduling/Overviews.tsx): fiecare zi își arată primele evenimente,
// „+N” deschide toată ziua într-o listă mică. Un eveniment își deschide detaliile, numărul zilei deschide ziua.
// Clic pe locul gol al unei zile: evenimentul nou, direct. Tras peste mai multe zile: o perioadă (la echipă, „Nu pot”).
// Pe telefon încap doar punctele: o zi care are ceva își deschide întâi lista. În plus: cine nu poate, ca o bandă.

import { useEffect, useMemo, useState } from 'react';
import { rangeFor, daysBetween } from '@/lib/calendar';
import { plural, fmtDayLong } from '@/lib/dates';
import { anchorFrom } from './PopoverShell';
import { hm } from './model';

const WEEKDAYS = ['lun.', 'mar.', 'mie.', 'joi', 'vin.', 'sâm.', 'dum.'];

// Un eveniment pe un rând mic: ora, punctul cu culoarea statusului, titlul. Fără `onClick` (pe telefon) e doar punctul.
export function VisitLine({ item, color, onClick }) {
  const Tag = onClick ? 'button' : 'span';
  return (
    <Tag
      {...(onClick && {
        type: 'button',
        title: item.title,
        onClick: (e) => {
          e.stopPropagation();
          onClick(e);
        },
      })}
      className={`sch-line${item.status === 'anulat' ? ' is-anulat' : ''}${item.meeting ? ' sch-line--meet' : ''}`}
    >
      <span className="sch-dot" style={{ background: color }} />
      {!item.allDay && <span className="sch-time">{hm(item.start)}</span>}
      <span className="sch-name">{item.title}</span>
    </Tag>
  );
}

// Zilele libere puse una după alta devin o bandă peste săptămână, cu numele scris o dată. Fiecare are rândul ei.
export function offBands(week, offByDay) {
  const out = [];
  week.forEach((d, i) => {
    for (const o of offByDay[d] || []) {
      const run = out.find((x) => x.b === i - 1 && x.o.slug === o.slug && x.o.note === o.note);
      if (run) run.b = i;
      else out.push({ o, a: i, b: i });
    }
  });
  const ends = [];
  for (const x of out.sort((p, q) => p.a - q.a || q.b - p.b)) {
    const free = ends.findIndex((end) => end < x.a);
    x.lane = free < 0 ? ends.length : free;
    ends[x.lane] = x.b;
  }
  return out;
}

export function MonthOverview({ day, today, itemsByDay, offByDay, colorOf, names, compact, onOpenDay, onOpenItem, onShowMore, onPickDays, onOpenOff, myId }) {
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
  const bands = useMemo(() => Array.from({ length: weeks }, (_, w) => offBands(days.slice(w * 7, w * 7 + 7), offByDay)), [days, weeks, offByDay]);

  return (
    <div className="sch-monthwrap">
      <div className="sch-month__wds">
        {WEEKDAYS.map((w) => (
          <span key={w}>{w}</span>
        ))}
      </div>
      <div className="sch-month" style={{ gridTemplateRows: `repeat(${weeks}, minmax(var(--cell-min), 1fr))` }}>
        {days.map((d, i) => {
          const list = itemsByDay[d] || [];
          const off = offByDay[d] || [];
          const inMonth = d.slice(0, 7) === day.slice(0, 7);
          const total = list.length + off.length;
          const col = i % 7;
          const row = bands[(i - col) / 7].filter((x) => x.a <= col && x.b >= col);
          const lanes = row.length ? Math.max(...row.map((x) => x.lane)) + 1 : 0;
          const room = Math.max(1, 4 - lanes);
          const shown = list.length > room ? list.slice(0, Math.max(1, room - 1)) : list;
          const more = list.length - shown.length;
          // Pe telefon toată ziua e un singur buton: lista ei sau, dacă e goală, evenimentul nou.
          const tap = (e) => (total ? onShowMore(d, anchorFrom(e)) : d >= today && onPickDays(d, d, anchorFrom(e)));
          const cell = compact
            ? {
                role: 'button',
                tabIndex: 0,
                'aria-label': [fmtDayLong(d), list.length > 0 && plural(list.length, 'eveniment', 'evenimente'), ...off.map((o) => `${names[o.slug]} nu poate`)].filter(Boolean).join(', '),
                'aria-disabled': (!total && d < today) || undefined,
                onClick: tap,
                onKeyDown: (e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), tap(e)),
              }
            : {
                onPointerDown: (e) => {
                  if (e.button !== 0 || e.target.closest('button')) return;
                  e.preventDefault();
                  setSel({ a: d, b: d, anchor: anchorFrom(e) });
                },
                onPointerEnter: () => sel && !sel.done && setSel({ ...sel, b: d }),
              };
          const number = `sch-n${d === today ? ' is-today' : ''}`;
          return (
            <div
              key={d}
              className={`sch-cell${inMonth ? '' : ' is-out'}${d < today ? ' is-past' : ''}${i % 7 === 6 ? ' is-last' : ''}${i >= days.length - 7 ? ' is-bottom' : ''}${inSel(d) ? ' is-sel' : ''}`}
              {...cell}
            >
              {compact ? (
                <span className={number}>{Number(d.slice(8))}</span>
              ) : (
                <button type="button" className={number} onClick={() => onOpenDay(d)} title="Deschide ziua">
                  {Number(d.slice(8))}
                </button>
              )}
              {lanes > 0 && (
                <div className="sch-bands">
                  {Array.from({ length: lanes }, (_, lane) => {
                    const x = row.find((r) => r.lane === lane);
                    if (!x) return <span key={lane} className="sch-band is-empty" />;
                    const o = off.find((y) => y.slug === x.o.slug) || x.o;
                    const name = `${names[o.slug]} nu poate`;
                    const cls = `sch-band${x.a === col ? ' is-start' : ''}${x.b === col ? ' is-end' : ''}${o.slug === myId ? ' is-mine' : ''}`;
                    if (compact) return <span key={lane} className={cls} />;
                    return (
                      <button key={lane} type="button" className={cls} title={o.note ? `${name}: ${o.note}` : name} aria-label={name} onClick={(e) => onOpenOff(o, anchorFrom(e))}>
                        {x.a === col && name}
                      </button>
                    );
                  })}
                </div>
              )}
              <div className="sch-items">
                {shown.map((it) => (
                  <VisitLine key={it.id} item={it} color={colorOf(it)} onClick={compact ? undefined : (e) => onOpenItem(it, anchorFrom(e))} />
                ))}
                {more > 0 && !compact && (
                  <button type="button" className="sch-more" onClick={(e) => onShowMore(d, anchorFrom(e))}>
                    +{plural(more, 'eveniment', 'evenimente')}
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
