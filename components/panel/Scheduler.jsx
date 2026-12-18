'use client';

// Calendarul Sound Masters. Reinterpretat după programatorul din aplicația clinicii:
// bara cu „Azi”, săgeți și titlul pe care apeși ca să sari la o zi; vederile Lună, Săptămână și Listă;
// filtrul pe oameni cu culoarea fiecăruia; ferestre mici lângă ce apeși; „Cine e liber” în loc de „Locuri libere”.
// Pe telefon pornește pe listă. Ce alegi (vederea, oamenii, anulatele) se ține minte în browser.

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  VIEWS,
  NO_CREW,
  rangeFor,
  rangeLabel,
  daysBetween,
  step,
  weekday,
  addDays,
  addMonths,
  monthStart,
  fmtWeekdayShort,
  fmtDayLong,
  freeOn,
} from '@/lib/calendar';
import Popover, { rectOf } from './Popover';
import NewEventForm from './NewEventForm';

const WEEKDAYS = ['L', 'Ma', 'Mi', 'J', 'V', 'S', 'D'];
const STATUS_LABEL = { terminat: 'Terminat', anulat: 'Anulat' };

function read(key, fallback) {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}
function write(key, value) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Navigare privată: alegerea doar nu se ține minte.
  }
}

const hours = (e) => [e.startTime, e.endTime].filter(Boolean).join(' - ');
const isTyping = (el) => el instanceof HTMLElement && (['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName) || el.isContentEditable);

export default function Scheduler({ data, base, myId = null, explicitView = false, newEvent = null }) {
  const router = useRouter();
  const { zone, view, day, today, people, events, daysOff, meetings, busy } = data;
  const isBoss = zone === 'boss';
  const storeKey = `sm.cal.${zone}`;

  const [selected, setSelected] = useState(isBoss ? null : myId ? [myId] : null);
  const [showCancelled, setShowCancelled] = useState(false);
  const [showFree, setShowFree] = useState(false);
  const [pop, setPop] = useState(null);
  const [search, setSearch] = useState('');
  const [jumpMonth, setJumpMonth] = useState(monthStart(day));

  const go = useCallback((d, v = view, replace = false) => {
    const url = `${base}?zi=${d}&vedere=${v}`;
    replace ? router.replace(url, { scroll: false }) : router.push(url, { scroll: false });
  }, [base, view, router]);

  // Ce s-a ales data trecută: oamenii, anulatele, vederea (pe telefon, lista).
  useEffect(() => {
    const saved = read(storeKey, {});
    if ('people' in saved) setSelected(saved.people);
    if (saved.cancelled) setShowCancelled(true);
    if (!explicitView) {
      const wanted = saved.view || (window.matchMedia('(max-width: 767px)').matches ? 'lista' : 'luna');
      if (wanted !== view) go(day, wanted, true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const remember = (patch) => write(storeKey, { ...read(storeKey, {}), ...patch });
  const setView = (v) => {
    remember({ view: v });
    go(day, v);
  };
  const choosePeople = (next) => {
    setSelected(next);
    remember({ people: next });
  };

  const color = useMemo(() => Object.fromEntries([...people.map((p) => [p.slug, p.color]), [NO_CREW.slug, NO_CREW.color]]), [people]);
  const names = useMemo(() => Object.fromEntries(people.map((p) => [p.slug, p.name])), [people]);
  const chips = useMemo(() => [...people.filter((p) => !p.removed), ...(isBoss ? [NO_CREW] : [])], [people, isBoss]);
  const isOn = (slug) => selected === null || selected.includes(slug);

  function toggle(slug) {
    const all = chips.map((c) => c.slug);
    const current = selected ?? all;
    const next = current.includes(slug) ? current.filter((x) => x !== slug) : [...current, slug];
    if (!next.length) return;
    choosePeople(all.every((s) => next.includes(s)) ? null : next);
  }

  const visible = useCallback(
    (e) => {
      if (!showCancelled && e.status === 'anulat') return false;
      if (selected === null) return true;
      if (!e.crew.length) return selected.includes(NO_CREW.slug);
      return e.crew.some((s) => selected.includes(s));
    },
    [selected, showCancelled]
  );
  const colorOf = (e) => {
    if (!e.crew.length) return NO_CREW.color;
    const s = e.crew.find((x) => isOn(x)) || e.crew[0];
    return color[s] || NO_CREW.color;
  };

  const byDay = useMemo(() => {
    const map = {};
    for (const e of events) if (visible(e)) (map[e.date] ||= []).push(e);
    for (const list of Object.values(map)) list.sort((a, b) => (a.startTime || '99').localeCompare(b.startTime || '99'));
    return map;
  }, [events, visible]);
  const offByDay = useMemo(() => {
    const map = {};
    for (const o of daysOff) if (isOn(o.slug) && names[o.slug]) (map[o.day] ||= []).push(o);
    return map;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [daysOff, selected, names]);
  const meetByDay = useMemo(() => {
    const map = {};
    if (selected === null) for (const m of meetings) (map[m.day] ||= []).push(m);
    return map;
  }, [meetings, selected]);

  // „Cine e liber”: oamenii aleși (sau toată echipa) care n-au alt eveniment și nu și-au luat ziua liberă.
  const candidates = useMemo(() => (selected ? selected.filter((s) => s !== NO_CREW.slug) : chips.filter((c) => c.slug !== NO_CREW.slug).map((c) => c.slug)), [selected, chips]);
  const freeFor = (d) => freeOn(busy, d, candidates);

  function nextFreeSaturday() {
    const need = selected === null ? 1 : candidates.length;
    for (let d = addDays(today, 1), i = 0; i < 400; d = addDays(d, 1), i++) {
      if (weekday(d) === 5 && freeFor(d).length >= need && need > 0) {
        setShowFree(true);
        go(d, view === 'lista' ? 'luna' : view);
        return;
      }
    }
  }

  const close = useCallback(() => setPop(null), []);
  const openEvent = (e, ev) => {
    ev.stopPropagation();
    setPop({ type: 'event', rect: rectOf(ev.currentTarget), event: e });
  };
  const openMeeting = (m, ev) => {
    ev.stopPropagation();
    setPop({ type: 'meeting', rect: rectOf(ev.currentTarget), meeting: m });
  };
  const openDay = (d, ev) => setPop({ type: 'day', rect: rectOf(ev.currentTarget), day: d });
  const openNew = (d, rect) => newEvent && setPop({ type: 'new', rect: rect || { left: window.innerWidth / 2 - 260, right: window.innerWidth / 2 - 260, top: 96, bottom: 96, width: 0, height: 0 }, day: d });

  // Tastatura, ca la clinică: T azi, ← → înapoi/înainte, M/W/L vederile, N eveniment nou.
  useEffect(() => {
    function onKey(e) {
      if (pop || isTyping(e.target) || e.metaKey || e.ctrlKey || e.altKey) return;
      const k = e.key.toLowerCase();
      if (k === 't') go(today);
      else if (e.key === 'ArrowLeft') go(step(view, day, -1));
      else if (e.key === 'ArrowRight') go(step(view, day, 1));
      else if (k === 'm') setView('luna');
      else if (k === 'w' || k === 's') setView('saptamana');
      else if (k === 'l') setView('lista');
      else if (k === 'n' && newEvent) openNew(day >= today ? day : today);
      else return;
      e.preventDefault();
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pop, view, day, today]);

  const { from, to } = rangeFor(view, day);
  const days = daysBetween(from, to);

  // ── bucăți refolosite ──
  const EventLine = ({ e }) => (
    <button type="button" className={`sch-line${e.status !== 'programat' ? ` is-${e.status}` : ''}`} onClick={(ev) => openEvent(e, ev)} title={e.title}>
      <span className="sch-dot" style={{ background: colorOf(e) }} />
      {e.startTime && <span className="sch-time">{e.startTime}</span>}
      <span className="sch-name">{e.title}</span>
    </button>
  );
  const OffLine = ({ o }) => (
    <span className="sch-off" title={o.note ? `${names[o.slug]}: ${o.note}` : names[o.slug]}>
      <span className="sch-dot sch-dot--ring" style={{ borderColor: color[o.slug] }} />
      {names[o.slug]} nu poate
    </span>
  );
  const MeetLine = ({ m }) => (
    <button type="button" className="sch-line sch-line--meet" onClick={(ev) => openMeeting(m, ev)}>
      <span className="sch-time">{m.time}</span>
      <span className="sch-name">Întâlnire: {m.name}</span>
    </button>
  );
  const FreeStrip = ({ d }) => {
    if (!showFree || d < today) return null;
    const free = freeFor(d);
    if (!candidates.length) return null;
    return (
      <span className={`sch-free${free.length ? '' : ' is-none'}`} title={free.map((s) => names[s]).join(', ')}>
        {free.length === candidates.length && candidates.length > 1 ? 'toți liberi' : free.length ? `${free.length === 1 ? names[free[0]] : `${free.length} liberi`}` : 'nimeni liber'}
      </span>
    );
  };

  // ── vederile ──
  function Month() {
    const weeks = days.length / 7;
    return (
      <div className="sch-month" style={{ gridTemplateRows: `auto repeat(${weeks}, minmax(6.5rem, 1fr))` }}>
        {WEEKDAYS.map((w) => (
          <span key={w} className="sch-wd">
            {w}
          </span>
        ))}
        {days.map((d) => {
          const list = byDay[d] || [];
          const off = offByDay[d] || [];
          const meet = meetByDay[d] || [];
          const items = list.length + off.length + meet.length;
          const shown = items > 4 ? list.slice(0, 3) : list;
          const more = list.length - shown.length;
          const inMonth = d.slice(0, 7) === day.slice(0, 7);
          return (
            <div
              key={d}
              className={`sch-cell${inMonth ? '' : ' is-out'}${d < today ? ' is-past' : ''}${d === today ? ' is-today' : ''}${d === day && view === 'luna' && d !== monthStart(day) ? ' is-picked' : ''}`}
              onClick={(ev) => openDay(d, ev)}
            >
              <span className="sch-n">{Number(d.slice(8))}</span>
              <div className="sch-items">
                {shown.map((e) => (
                  <EventLine key={e.id} e={e} />
                ))}
                {more > 0 && (
                  <button type="button" className="sch-more" onClick={(ev) => (ev.stopPropagation(), openDay(d, ev))}>
                    +{more} {more === 1 ? 'eveniment' : 'evenimente'}
                  </button>
                )}
                {items <= 4 && meet.map((m) => <MeetLine key={m.leadId} m={m} />)}
                {items <= 4 && off.map((o) => <OffLine key={o.id} o={o} />)}
              </div>
              <FreeStrip d={d} />
            </div>
          );
        })}
      </div>
    );
  }

  function Week() {
    return (
      <div className="sch-week">
        {days.map((d) => {
          const list = byDay[d] || [];
          return (
            <section key={d} className={`sch-col${d === today ? ' is-today' : ''}${d < today ? ' is-past' : ''}`} onClick={(ev) => ev.target === ev.currentTarget && openDay(d, ev)}>
              <button type="button" className="sch-colhead" onClick={(ev) => openDay(d, ev)}>
                <span>{fmtWeekdayShort(d)}</span>
                <b>{Number(d.slice(8))}</b>
              </button>
              <FreeStrip d={d} />
              {(offByDay[d] || []).map((o) => (
                <OffLine key={o.id} o={o} />
              ))}
              {(meetByDay[d] || []).map((m) => (
                <MeetLine key={m.leadId} m={m} />
              ))}
              {list.map((e) => (
                <button key={e.id} type="button" className={`sch-card${e.status !== 'programat' ? ` is-${e.status}` : ''}`} style={{ '--c': colorOf(e) }} onClick={(ev) => openEvent(e, ev)}>
                  {hours(e) && <span className="sch-card__time">{hours(e)}</span>}
                  <strong>{e.title}</strong>
                  {e.location && <span className="sch-card__meta">{e.location}</span>}
                  {e.crew.length > 0 && (
                    <span className="sch-card__crew">
                      {e.crew.map((s) => (
                        <span key={s}>
                          <span className="sch-dot" style={{ background: color[s] }} />
                          {names[s] || s}
                        </span>
                      ))}
                    </span>
                  )}
                  {e.status !== 'programat' && <span className="sch-card__meta">{STATUS_LABEL[e.status]}</span>}
                </button>
              ))}
            </section>
          );
        })}
      </div>
    );
  }

  function List() {
    const q = search.trim().toLowerCase();
    const match = (e) => !q || [e.title, e.clientName, e.location, ...e.crew.map((s) => names[s] || '')].join(' ').toLowerCase().includes(q);
    const groups = days
      .map((d) => ({ d, list: (byDay[d] || []).filter(match), off: q ? [] : offByDay[d] || [], meet: q ? [] : meetByDay[d] || [] }))
      .filter((g) => g.list.length || g.off.length || g.meet.length);
    return (
      <div className="sch-list">
        <label className="field sch-search">
          <span>Caută (titlu, client, locație, om)</span>
          <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} />
        </label>
        {groups.length === 0 ? (
          <p className="adm-muted">{q ? 'Nimic găsit în următoarele 90 de zile.' : 'Nimic în următoarele 90 de zile.'}</p>
        ) : (
          groups.map((g) => (
            <section key={g.d} className={`sch-group${g.d === today ? ' is-today' : ''}`}>
              <h3 className="sch-group__day">
                {fmtDayLong(g.d)}
                {g.d === today && <span className="adm-tag">azi</span>}
              </h3>
              {g.list.map((e) => (
                <button key={e.id} type="button" className={`sch-row${e.status !== 'programat' ? ` is-${e.status}` : ''}`} style={{ '--c': colorOf(e) }} onClick={(ev) => openEvent(e, ev)}>
                  <span className="sch-row__time">{e.startTime || '·'}</span>
                  <span className="sch-row__main">
                    <strong>{e.title}</strong>
                    <span className="adm-muted adm-small">{[e.location, e.crew.map((s) => names[s] || s).join(', ') || 'fără echipă', STATUS_LABEL[e.status]].filter(Boolean).join(' · ')}</span>
                  </span>
                </button>
              ))}
              {g.meet.map((m) => (
                <MeetLine key={m.leadId} m={m} />
              ))}
              {g.off.map((o) => (
                <OffLine key={o.id} o={o} />
              ))}
            </section>
          ))
        )}
      </div>
    );
  }

  // ── ferestrele ──
  function EventPop({ e }) {
    return (
      <Popover
        rect={pop.rect}
        onClose={close}
        accent={colorOf(e)}
        title={e.title}
        footer={
          <>
            {e.sheet && (
              <Link href={e.sheet} className="btn btn--small btn--ghost">
                Fișa A4
              </Link>
            )}
            <Link href={e.href} className="btn btn--small">
              {isBoss ? 'Deschide fișa clientului' : 'Deschide evenimentul'}
            </Link>
          </>
        }
      >
        <p className="pop__when">
          {fmtDayLong(e.date)}
          {hours(e) && ` · ${hours(e)}`}
          {e.status !== 'programat' && <span className={`adm-tag${e.status === 'anulat' ? ' adm-tag--off' : ''}`}>{STATUS_LABEL[e.status]}</span>}
        </p>
        <dl className="pop__facts">
          {e.arriveTime && (
            <>
              <dt>Echipa ajunge</dt>
              <dd>{e.arriveTime}</dd>
            </>
          )}
          {e.location && (
            <>
              <dt>Locație</dt>
              <dd>{e.location}</dd>
            </>
          )}
          {e.clientName && (
            <>
              <dt>Client</dt>
              <dd>
                {e.clientName}
                {e.clientPhone && (
                  <>
                    {' · '}
                    <a href={`tel:${e.clientPhone.replace(/\s/g, '')}`}>{e.clientPhone}</a>
                  </>
                )}
              </dd>
            </>
          )}
          <dt>Echipa</dt>
          <dd>
            {e.crew.length ? (
              <ul className="pop__crew">
                {e.crew.map((s) => (
                  <li key={s}>
                    <span className="sch-dot" style={{ background: color[s] }} />
                    {names[s] || s}
                    {s === myId && <span className="adm-muted"> (tu)</span>}
                  </li>
                ))}
              </ul>
            ) : (
              'nimeni încă'
            )}
          </dd>
        </dl>
      </Popover>
    );
  }

  function DayPop({ d }) {
    const list = byDay[d] || [];
    const off = offByDay[d] || [];
    const meet = meetByDay[d] || [];
    const free = d >= today ? freeFor(d) : [];
    return (
      <Popover
        rect={pop.rect}
        onClose={close}
        width={320}
        title={<span className="pop__cap">{fmtDayLong(d)}</span>}
        footer={
          <>
            <button type="button" className="adm-link adm-small" onClick={() => (close(), go(d, 'saptamana'))}>
              Săptămâna asta
            </button>
            {newEvent && d >= today && (
              <button type="button" className="btn btn--small" onClick={() => setPop({ type: 'new', rect: pop.rect, day: d })}>
                + Eveniment
              </button>
            )}
          </>
        }
      >
        {list.length === 0 && meet.length === 0 && <p className="adm-muted adm-small">Niciun eveniment.</p>}
        <div className="sch-items">
          {list.map((e) => (
            <EventLine key={e.id} e={e} />
          ))}
          {meet.map((m) => (
            <MeetLine key={m.leadId} m={m} />
          ))}
          {off.map((o) => (
            <OffLine key={o.id} o={o} />
          ))}
        </div>
        {d >= today && candidates.length > 0 && (
          <p className="adm-small pop__free">
            <span className="adm-muted">Liberi: </span>
            {free.length ? free.map((s) => names[s]).join(', ') : 'nimeni'}
          </p>
        )}
      </Popover>
    );
  }

  function JumpPop() {
    const start = rangeFor('luna', jumpMonth).from;
    const grid = daysBetween(start, addDays(start, 41));
    const most = Math.max(1, ...grid.map((d) => busy[d]?.n || 0));
    return (
      <Popover rect={pop.rect} onClose={close} width={300} title={<span className="pop__cap">{rangeLabel('luna', jumpMonth)}</span>}>
        <div className="jump__nav">
          <button type="button" onClick={() => setJumpMonth(addMonths(jumpMonth, -1))} aria-label="Luna anterioară">
            ‹
          </button>
          <button type="button" onClick={() => setJumpMonth(addMonths(jumpMonth, 1))} aria-label="Luna următoare">
            ›
          </button>
        </div>
        <div className="jump">
          {WEEKDAYS.map((w) => (
            <span key={w} className="jump__wd">
              {w}
            </span>
          ))}
          {grid.map((d) => {
            const n = busy[d]?.n || 0;
            const dots = n ? Math.max(1, Math.round((n / most) * 3)) : 0;
            return (
              <button
                key={d}
                type="button"
                className={`jump__day${d.slice(0, 7) === jumpMonth.slice(0, 7) ? '' : ' is-out'}${d === today ? ' is-today' : ''}${d === day ? ' is-picked' : ''}`}
                onClick={() => (close(), go(d))}
                aria-label={`${fmtDayLong(d)}${n ? `, ${n} ${n === 1 ? 'eveniment' : 'evenimente'}` : ''}`}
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
      </Popover>
    );
  }

  const label = rangeLabel(view, day);
  return (
    <div className="sch">
      <div className="sch-bar">
        <div className="sch-bar__nav">
          <button type="button" className="btn btn--small btn--ghost" onClick={() => go(today)} title="Azi (T)">
            Azi
          </button>
          <button type="button" className="sch-arrow" onClick={() => go(step(view, day, -1))} aria-label="Înapoi" title="Înapoi (←)">
            ‹
          </button>
          <button type="button" className="sch-arrow" onClick={() => go(step(view, day, 1))} aria-label="Înainte" title="Înainte (→)">
            ›
          </button>
          <button
            type="button"
            className="sch-title"
            aria-haspopup="dialog"
            onClick={(ev) => {
              setJumpMonth(monthStart(day));
              setPop({ type: 'jump', rect: rectOf(ev.currentTarget) });
            }}
          >
            {label} <span aria-hidden="true">▾</span>
          </button>
        </div>
        <div className="sch-bar__tools">
          <button type="button" className={`chip${showFree ? ' chip--free' : ''}`} aria-pressed={showFree} onClick={() => setShowFree(!showFree)} title="Arată cine e liber în fiecare zi">
            Cine e liber
          </button>
          {showFree && (
            <button type="button" className="adm-link adm-small" onClick={nextFreeSaturday}>
              Următoarea sâmbătă liberă →
            </button>
          )}
          {newEvent && (
            <button type="button" className="btn btn--small" onClick={(ev) => openNew(day >= today ? day : today, rectOf(ev.currentTarget))} title="Eveniment nou (N)">
              + Eveniment
            </button>
          )}
          <div className="sch-views" role="group" aria-label="Vederea">
            {VIEWS.map(([k, l, key]) => (
              <button key={k} type="button" aria-pressed={view === k} onClick={() => setView(k)} title={`${l} (${key})`}>
                {l}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="sch-people" role="group" aria-label="Oamenii din calendar">
        <button type="button" className="sch-pill" aria-pressed={selected === null} onClick={() => choosePeople(null)}>
          Toți
        </button>
        {myId && (
          <button type="button" className="sch-pill" aria-pressed={selected?.length === 1 && selected[0] === myId} onClick={() => choosePeople([myId])}>
            Doar eu
          </button>
        )}
        <span className="sch-sep" aria-hidden="true" />
        {chips.map((c) => (
          <button key={c.slug} type="button" className={`sch-pill sch-pill--person${isOn(c.slug) ? '' : ' is-off'}`} aria-pressed={isOn(c.slug)} onClick={() => toggle(c.slug)}>
            <span className="sch-check" style={{ background: isOn(c.slug) ? c.color : 'transparent', boxShadow: `inset 0 0 0 2px ${c.color}` }} aria-hidden="true">
              {isOn(c.slug) ? '✓' : ''}
            </span>
            {c.name}
          </button>
        ))}
        <label className="sch-cancelled">
          <input
            type="checkbox"
            checked={showCancelled}
            onChange={(e) => {
              setShowCancelled(e.target.checked);
              remember({ cancelled: e.target.checked });
            }}
          />
          Arată anulatele
        </label>
      </div>

      <div className="sch-body">{view === 'saptamana' ? Week() : view === 'lista' ? List() : Month()}</div>

      {pop?.type === 'event' && EventPop({ e: pop.event })}
      {pop?.type === 'day' && DayPop({ d: pop.day })}
      {pop?.type === 'jump' && JumpPop()}
      {pop?.type === 'meeting' && (
        <Popover
          rect={pop.rect}
          onClose={close}
          accent="#ffffff"
          title={`Întâlnire cu ${pop.meeting.name}`}
          footer={
            <Link href={pop.meeting.href} className="btn btn--small">
              Deschide fișa clientului
            </Link>
          }
        >
          <p className="pop__when">
            {fmtDayLong(pop.meeting.day)} · {pop.meeting.time}
          </p>
          {pop.meeting.phone && (
            <p>
              <a href={`tel:${pop.meeting.phone.replace(/\s/g, '')}`}>{pop.meeting.phone}</a>
            </p>
          )}
        </Popover>
      )}
      {pop?.type === 'new' && newEvent && (
        <Popover rect={pop.rect} onClose={close} width={560} title="Eveniment fără ofertă">
          <NewEventForm {...newEvent} defaultDate={pop.day} bare onCancel={close} />
        </Popover>
      )}
    </div>
  );
}
