'use client';

// Calendarul Sound Masters, pornit din programatorul clinicii (my_clinic, src/features/scheduling): bara cu Astăzi,
// săgeți și data pe care apeși ca să sari la o zi; vederile Zi, Săptămână, Lună; filtrul pe oameni.
// Medicii devin oamenii echipei, programările devin evenimente, concediul devine „nu pot”.
// E la fel pentru boss și echipă: apeși pe o zi sau pe o oră liberă și completezi direct evenimentul nou, iar
// evenimentele se mută cu mouse-ul. Fără oră aleasă pornesc la 17:00. Culoarea spune statusul.
// În plus, fiecare om din echipă își pune zilele în care nu poate, trăgând peste ele sau din „Nu pot”.
// Înălțimea orelor se schimbă din rotiță (vezi CalendarGrid). Lista evenimentelor e pagina Evenimente.

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { VIEWS, NO_CREW, isView, rangeLabel, step, addDays, fmtDayLong, isDay } from '@/lib/calendar';
import Icon from '@/components/Icon';
import { ConfirmProvider, useConfirm } from './Confirm';
import PopoverShell, { anchorFrom } from './PopoverShell';
import DateJump from './DateJump';
import PeopleFilter from './PeopleFilter';
import { MonthOverview, VisitLine } from './Overviews';
import { MEET_COL, at, dayOf, hm, blockEnd, eventItem, meetingItem } from './model';
import { lookFor, LEGEND, STATUS_LOOK } from './colors';
import NewEventForm from '../NewEventForm';
import FormFoot from '../FormFoot';

const CalendarGrid = dynamic(() => import('./CalendarGrid'), { ssr: false, loading: () => <p className="adm-muted sch-loading">Se încarcă calendarul…</p> });

const GRID_VIEW = { zi: 'day', saptamana: 'week' };
const DRAFT_SELECTOR = '[data-draft="1"]';
const DEFAULT_START = '17:00';

function readStore(key, fallback) {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}
function writeStore(key, value) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Navigare privată: setarea doar nu se ține minte.
  }
}
const isTyping = (el) => el instanceof HTMLElement && (['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName) || el.isContentEditable);

export default function Workspace(props) {
  return (
    <ConfirmProvider>
      <SchedulingWorkspace {...props} />
    </ConfirmProvider>
  );
}

function SchedulingWorkspace({ data, base, myId = null, explicitView = false, newEvent }) {
  const router = useRouter();
  const confirm = useConfirm();
  const { zone, view, day, today, people, events, daysOff, meetings, busy } = data;
  const canOff = Boolean(myId);
  const storeKey = `sm.cal.${zone}`;

  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const t = window.setInterval(() => setNow(new Date()), 30_000);
    return () => window.clearInterval(t);
  }, []);

  const [popover, setPopover] = useState(null);
  const [draft, setDraft] = useState(null);
  const [highlightedId, setHighlightedId] = useState(null);
  const [patches, setPatches] = useState({});
  const [showCancelled, setShowCancelled] = useState(false);
  const [selectedIds, setSelectedIds] = useState(null);
  const [showOff, setShowOff] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  const [message, setMessage] = useState('');

  const go = useCallback(
    (d, v = view, replace = false) => {
      const url = `${base}?zi=${d}&vedere=${v}`;
      replace ? router.replace(url, { scroll: false }) : router.push(url, { scroll: false });
    },
    [base, view, router],
  );
  const setView = (v) => {
    writeStore(`${storeKey}.view`, v);
    go(day, v);
  };

  // Vederea, oamenii aleși și „Anulat” se țin minte în browser. Pe telefon pornește cu luna.
  useEffect(() => {
    setShowCancelled(readStore(`${storeKey}.cancelled`, false));
    setSelectedIds(readStore(`${storeKey}.people`, null));
    const mq = window.matchMedia('(max-width: 767px)');
    const sync = () => setIsMobile(mq.matches);
    sync();
    mq.addEventListener('change', sync);
    if (!explicitView) {
      const saved = readStore(`${storeKey}.view`, null);
      const wanted = isView(saved) ? saved : mq.matches ? 'luna' : 'saptamana';
      if (wanted !== view) go(day, wanted, true);
    }
    return () => mq.removeEventListener('change', sync);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function changeShowCancelled(next) {
    setShowCancelled(next);
    writeStore(`${storeKey}.cancelled`, next);
  }
  function changeSelected(next) {
    setSelectedIds(next);
    writeStore(`${storeKey}.people`, next);
  }
  const flash = (id) => {
    setHighlightedId(id);
    window.setTimeout(() => setHighlightedId(null), 3200);
  };

  // ── oamenii (coloanele) ──
  const names = useMemo(() => Object.fromEntries([...people.map((p) => [p.slug, p.name]), [NO_CREW.slug, NO_CREW.name]]), [people]);
  const colors = useMemo(() => Object.fromEntries(people.map((p) => [p.slug, p.color])), [people]);

  const allItems = useMemo(() => [...events.map((e) => eventItem(patches[e.id] ? { ...e, ...patches[e.id] } : e)), ...meetings.map(meetingItem)], [events, meetings, patches]);

  const dayCounts = useMemo(() => {
    const map = {};
    for (const it of allItems) {
      if (it.status === 'anulat' || dayOf(it.start) !== day) continue;
      for (const r of it.resourceId) map[r] = (map[r] || 0) + 1;
    }
    return map;
  }, [allItems, day]);

  const columns = useMemo(() => {
    const cols = people
      .filter((p) => !p.removed || allItems.some((it) => it.resourceId.includes(p.slug)))
      .map((p) => ({ id: p.slug, name: p.name, color: p.color, person: true, count: dayCounts[p.slug] || 0 }));
    cols.push({ id: NO_CREW.slug, name: NO_CREW.name, color: NO_CREW.color, count: dayCounts[NO_CREW.slug] || 0 });
    return cols;
  }, [people, allItems, dayCounts]);

  const selection = useMemo(() => {
    if (!selectedIds) return null;
    const known = selectedIds.filter((id) => columns.some((c) => c.id === id));
    return known.length ? known : null;
  }, [selectedIds, columns]);

  const offMap = useMemo(() => Object.fromEntries(daysOff.map((o) => [`${o.slug}|${o.day}`, o])), [daysOff]);
  const offOn = useCallback((slug, d) => offMap[`${slug}|${d}`], [offMap]);
  const offToday = useMemo(() => new Set(columns.filter((c) => offOn(c.id, day)).map((c) => c.id)), [columns, offOn, day]);

  const chosen = useMemo(() => columns.filter((c) => selection === null || selection.includes(c.id)), [columns, selection]);
  // Cu „Toți”, în vederea Zi, cine nu poate toată ziua ocupă loc doar dacă ceri.
  const hiddenOff = useMemo(() => {
    if (view !== 'zi' || selection !== null || showOff) return [];
    const hidden = chosen.filter((c) => offToday.has(c.id) && !dayCounts[c.id]);
    return hidden.length === chosen.length ? [] : hidden;
  }, [view, selection, showOff, chosen, offToday, dayCounts]);
  const visibleCols = useMemo(() => {
    const cols = chosen.filter((c) => !hiddenOff.includes(c));
    // Întâlnirile cu clienții au coloana lor în vederea Zi, doar când există.
    if (selection === null && allItems.some((it) => it.meeting && dayOf(it.start) === day)) cols.push({ ...MEET_COL, count: dayCounts[MEET_COL.id] || 0 });
    return cols;
  }, [chosen, hiddenOff, selection, allItems, day, dayCounts]);
  const visibleIds = useMemo(() => new Set(visibleCols.map((c) => c.id)), [visibleCols]);
  const onScreen = useCallback((it) => (it.meeting ? selection === null : it.resourceId.some((r) => visibleIds.has(r))), [visibleIds, selection]);

  // Zilele în care nu pot, ca blocuri „toată ziua” (de unde își șterge fiecare zilele lui).
  const offItems = useMemo(
    () =>
      daysOff
        .filter((o) => names[o.slug])
        .map((o) => ({
          id: `o${o.id}`,
          title: `${names[o.slug]} nu poate${o.note ? ` (${o.note})` : ''}`,
          start: at(o.day),
          end: at(addDays(o.day, 1)),
          allDay: true,
          resourceId: [o.slug],
          off: o,
          status: 'off',
        })),
    [daysOff, names],
  );

  const gridItems = useMemo(
    () => [...allItems.filter((it) => it.status !== 'anulat' && onScreen(it)), ...offItems.filter((it) => visibleIds.has(it.off.slug))],
    [allItems, offItems, onScreen, visibleIds],
  );
  const gridCancelled = useMemo(() => (showCancelled ? allItems.filter((it) => it.status === 'anulat' && onScreen(it)) : []), [showCancelled, allItems, onScreen]);

  // ── mutat cu mouse-ul ──
  async function patchEvent(item, changes) {
    const id = item.event.id;
    const before = patches[id];
    setPatches((p) => ({ ...p, [id]: { ...(p[id] || {}), ...changes } }));
    const res = await fetch(`/api/boss/events/${id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(changes) });
    const j = await res.json().catch(() => ({}));
    if (!res.ok) {
      setPatches((p) => ({ ...p, [id]: before }));
      setMessage(j.error || 'Nu am putut muta evenimentul.');
      return false;
    }
    flash(item.id);
    router.refresh();
    return true;
  }

  // Cine nu poate sau e deja la alt eveniment în ziua nouă: întreabă înainte.
  function warningsFor(crew, d, exceptId) {
    const out = [];
    for (const s of crew) {
      if (!names[s] || s === NO_CREW.slug) continue;
      const off = offOn(s, d);
      if (off) out.push(`${names[s]} nu poate în ${fmtDayLong(d)}${off.note ? ` (${off.note})` : ''}.`);
      else if (events.some((e) => e.id !== exceptId && e.status !== 'anulat' && e.date === d && e.crew.includes(s))) out.push(`${names[s]} e deja la alt eveniment în ziua asta.`);
    }
    return out;
  }

  async function handleDrop(item, start, targetId, toAllDay) {
    if (!item.event) return;
    const e = item.event;
    let crew = e.crew;
    if (view === 'zi' && targetId && !item.resourceId.includes(targetId) && targetId !== MEET_COL.id) {
      if (e.crew.length > 1) {
        setMessage(`„${e.title}” are mai mulți oameni: am mutat doar ora. Echipa o schimbi din fișa evenimentului.`);
      } else crew = targetId === NO_CREW.slug ? [] : [targetId];
    }
    const d = dayOf(start);
    // Mutat pe altă zi: o abatere de un singur pas e tremurul mâinii, nu altă oră.
    const min = (t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3));
    const kept = d !== e.date && e.startTime && Math.abs(min(hm(start)) - min(e.startTime)) <= 30;
    const changes = { date: d, startTime: toAllDay ? '' : kept ? e.startTime : hm(start) };
    if (crew !== e.crew) changes.crew = crew;
    const w = warningsFor(crew, d, e.id);
    if (w.length && !(await confirm({ title: 'Muți totuși evenimentul?', body: w.map((x) => <p key={x}>{x}</p>), confirmLabel: 'Mută', cancelLabel: 'Renunță' }))) return;
    if (await patchEvent(item, changes)) setMessage('Evenimentul a fost mutat.');
  }

  // ── clic pe o zi sau pe o oră liberă: evenimentul nou, cu blocul desenat în grilă ──
  // Fără oră (vederea Lună, „toată ziua”, butonul, tasta N) pornește la 17:00.
  function openBooking({ personId, start, anchor }) {
    const crew = personId && personId !== NO_CREW.slug && personId !== MEET_COL.id ? [personId] : [];
    setDraft({ start, end: blockEnd(start), personId: crew[0] || NO_CREW.slug, title: 'Eveniment nou' });
    setPopover({ type: 'book', anchor: { ...anchor, selector: DRAFT_SELECTOR }, day: dayOf(start), startTime: hm(start), crew });
  }
  const bookDay = (d, anchor, personId = null) => openBooking({ personId, start: at(d, DEFAULT_START), anchor });
  function openOff(from, to, anchor) {
    setDraft(null);
    setPopover({ type: 'off', anchor, from, to: to || from });
  }
  function handleSelectSlot({ start, end, personId, allDay, anchor }) {
    if (start < at(today)) return setMessage('Ziua a trecut.');
    const last = dayOf(new Date(end.getTime() - 1));
    // Tras peste mai multe zile: o perioadă în care nu poți (echipa).
    if (canOff && last > dayOf(start)) return openOff(dayOf(start), last, anchor);
    if (allDay) return bookDay(dayOf(start), anchor, personId);
    openBooking({ personId, start, anchor });
  }
  function pickDays(from, to, anchor) {
    if (from !== to && canOff) return openOff(from, to, anchor);
    bookDay(from, anchor);
  }
  function handleNew() {
    bookDay(day < today ? today : day, { x: window.innerWidth / 2 - 280, y: 96 }, selection?.length === 1 ? selection[0] : null);
  }
  const onDraft = useCallback(({ date, startTime, crew, title }) => {
    if (!isDay(date)) return;
    const s = at(date, startTime || DEFAULT_START);
    setDraft({ start: s, end: blockEnd(s), personId: crew[0] || NO_CREW.slug, title: title || 'Eveniment nou' });
  }, []);

  const closePopover = useCallback(() => {
    setPopover(null);
    setDraft(null);
  }, []);

  // Tastatura: T azi, N nou, D/W/M vederile, săgețile înapoi și înainte.
  useEffect(() => {
    function onKey(e) {
      if (isTyping(e.target) || popover || e.metaKey || e.ctrlKey || e.altKey || document.querySelector('.sm-confirm, .jump-panel')) return;
      const key = e.key.toLowerCase();
      if (key === 't') go(today);
      else if (key === 'n') handleNew();
      else if (key === 'd' || key === 'z') setView('zi');
      else if (key === 'w' || key === 's') setView('saptamana');
      else if (key === 'm') setView('luna');
      else if (e.key === 'ArrowLeft') go(step(view, day, -1));
      else if (e.key === 'ArrowRight') go(step(view, day, 1));
      else return;
      e.preventDefault();
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view, day, popover, visibleCols, today]);

  // Telefonul: glisezi stânga-dreapta ca să treci la ziua (săptămâna, luna) vecină.
  const touchStart = useRef(null);
  function onTouchStart(e) {
    touchStart.current = e.touches.length === 1 ? { x: e.touches[0].clientX, y: e.touches[0].clientY } : null;
  }
  function onTouchEnd(e) {
    const s = touchStart.current;
    touchStart.current = null;
    if (!s || !isMobile || popover || e.touches.length) return;
    const t = e.changedTouches[0];
    const dx = t.clientX - s.x;
    if (Math.abs(dx) < 70 || Math.abs(t.clientY - s.y) > 40) return;
    go(step(view, day, dx < 0 ? 1 : -1));
  }

  useEffect(() => {
    if (!message) return;
    const t = window.setTimeout(() => setMessage(''), 5000);
    return () => window.clearTimeout(t);
  }, [message]);

  const colorOfItem = (it) => lookFor(it, now).accent;
  const itemsByDay = useMemo(() => {
    const map = {};
    for (const it of allItems) {
      if ((!showCancelled && it.status === 'anulat') || !onScreen(it)) continue;
      (map[dayOf(it.start)] ||= []).push(it);
    }
    for (const list of Object.values(map)) list.sort((a, b) => a.start - b.start);
    return map;
  }, [allItems, onScreen, showCancelled]);
  const offByDay = useMemo(() => {
    const map = {};
    for (const o of daysOff) if (visibleIds.has(o.slug) && names[o.slug]) (map[o.day] ||= []).push(o);
    return map;
  }, [daysOff, visibleIds, names]);

  // Pe telefon o zi nu are loc de coloane pe oameni: toate evenimentele stau într-una.
  const gridDate = useMemo(() => at(day, '12:00'), [day]);
  const gridColumns = view === 'zi' && isMobile ? [] : visibleCols;

  return (
    <div className="sch">
      <div className="sch-bar">
        <div className="sch-bar__nav">
          <button type="button" className="btn btn--small btn--ghost" onClick={() => go(today)} title="Astăzi (T)">
            Astăzi
          </button>
          <button type="button" className="sch-arrow" onClick={() => go(step(view, day, -1))} aria-label="Înapoi" title="Înapoi (←)">
            <Icon name="back" size={18} />
          </button>
          <button type="button" className="sch-arrow" onClick={() => go(step(view, day, 1))} aria-label="Înainte" title="Înainte (→)">
            <Icon name="next" size={18} />
          </button>
          <DateJump label={rangeLabel(view, day)} day={day} today={today} busy={busy} people={selection} onPick={(d) => go(d)} />
        </div>

        <div className="sch-bar__tools">
          <div className="sch-views" role="group" aria-label="Vederea">
            {VIEWS.map(([k, l, key]) => (
              <button key={k} type="button" aria-pressed={view === k} onClick={() => setView(k)} title={`${l} (${key})`}>
                {l}
              </button>
            ))}
          </div>
          {canOff && (
            <button
              type="button"
              className="btn btn--small btn--ghost"
              title="Zilele în care nu poți. Poți și să tragi peste ele în calendar."
              onClick={() => openOff(day < today ? today : day, day < today ? today : day, { x: window.innerWidth / 2 - 170, y: 96 })}
            >
              Nu pot
            </button>
          )}
          <button type="button" className="btn btn--small" onClick={handleNew} title="Eveniment nou (N)">
            + Eveniment
          </button>
        </div>
      </div>

      <div className="sch-filterrow">
        <PeopleFilter columns={columns} selected={selection} onChange={changeSelected} myId={myId} offIds={view === 'zi' ? offToday : undefined} />
        {hiddenOff.length > 0 && !isMobile && (
          <button type="button" className="sch-offnote" onClick={() => setShowOff(true)}>
            Nu pot: {hiddenOff.map((c) => c.name).join(', ')} · arată
          </button>
        )}
        <ul className="sch-legend" aria-label="Culorile">
          {LEGEND.map((l) => (
            <li key={l.label}>
              <span className="sch-dot" style={{ background: l.outline ? 'transparent' : l.accent, boxShadow: l.outline ? `inset 0 0 0 2px ${l.accent}` : undefined }} />
              {l.label}
            </li>
          ))}
          <li>
            <button
              type="button"
              aria-pressed={showCancelled}
              onClick={() => changeShowCancelled(!showCancelled)}
              title={showCancelled ? 'Ascunde evenimentele anulate' : 'Arată evenimentele anulate'}
            >
              <span className="sch-dot" style={{ background: showCancelled ? STATUS_LOOK.anulat.accent : 'transparent', boxShadow: `inset 0 0 0 2px ${STATUS_LOOK.anulat.accent}` }} />
              Anulat
            </button>
          </li>
        </ul>
      </div>

      <div className="sch-body" aria-live="polite" onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
        {view === 'luna' ? (
          <MonthOverview
            day={day}
            today={today}
            itemsByDay={itemsByDay}
            offByDay={offByDay}
            colorOf={colorOfItem}
            names={names}
            compact={isMobile}
            onPickDays={pickDays}
            onOpenDay={(d) => go(d, 'zi')}
            onOpenItem={(it, anchor) => setPopover({ type: 'item', anchor, item: it })}
            onOpenOff={(o, anchor) => setPopover({ type: 'offItem', anchor, off: o })}
            onShowMore={(d, anchor) => setPopover({ type: 'day', anchor, day: d })}
            myId={myId}
          />
        ) : (
          <div className="sch-gridwrap">
            <CalendarGrid
              view={GRID_VIEW[view]}
              date={gridDate}
              onNavigate={(d) => go(dayOf(d))}
              columns={gridColumns}
              items={gridItems}
              cancelled={gridCancelled}
              draft={draft && (!gridColumns.length || view === 'saptamana' || visibleIds.has(draft.personId)) ? draft : null}
              now={now}
              onSelectSlot={handleSelectSlot}
              onSelectItem={(it, anchor) => setPopover(it.off ? { type: 'offItem', anchor, off: it.off } : { type: 'item', anchor, item: it })}
              onItemDrop={handleDrop}
              onHeaderClick={(id) => {
                if (!columns.some((c) => c.id === id && c.person)) return;
                changeSelected([id]);
                setView('saptamana');
              }}
              offOn={offOn}
              highlightedId={highlightedId}
              names={names}
            />
          </div>
        )}
      </div>

      {message && (
        <p className="sch-toast" role="status">
          {message}
        </p>
      )}

      {popover?.type === 'day' && (
        <PopoverShell
          anchor={popover.anchor}
          onClose={closePopover}
          width={320}
          title={<span className="pop__cap">{fmtDayLong(popover.day)}</span>}
          footer={
            <>
              <button type="button" className="adm-link adm-small pop__left" onClick={() => (closePopover(), go(popover.day, 'zi'))}>
                Deschide ziua
              </button>
              {popover.day >= today && (
                <button type="button" className="btn btn--small" onClick={() => bookDay(popover.day, popover.anchor)}>
                  + Eveniment
                </button>
              )}
            </>
          }
        >
          <div className="sch-items">
            {(itemsByDay[popover.day] || []).map((it) => (
              <VisitLine key={it.id} item={it} color={colorOfItem(it)} onClick={(e) => setPopover({ type: 'item', anchor: anchorFrom(e), item: it })} />
            ))}
            {(offByDay[popover.day] || []).map((o) => (
              <button key={o.id} type="button" className="sch-off" onClick={(e) => setPopover({ type: 'offItem', anchor: anchorFrom(e), off: o })}>
                <span className="sch-dot sch-dot--ring" style={{ borderColor: colors[o.slug] }} />
                {names[o.slug]} nu poate{o.note ? ` (${o.note})` : ''}
              </button>
            ))}
          </div>
        </PopoverShell>
      )}

      {popover?.type === 'item' && <ItemPopover anchor={popover.anchor} item={popover.item} names={names} myId={myId} now={now} onClose={closePopover} />}

      {popover?.type === 'book' && (
        <PopoverShell
          anchor={popover.anchor}
          onClose={closePopover}
          width={600}
          title="Eveniment nou"
          dirty={Boolean(draft && draft.title !== 'Eveniment nou')}
          headerActions={
            canOff ? (
              <button type="button" className="adm-link adm-small" onClick={() => openOff(popover.day, popover.day, popover.anchor)}>
                Nu pot în ziua asta
              </button>
            ) : null
          }
        >
          <NewEventForm
            {...newEvent}
            defaultDate={popover.day}
            defaultStartTime={popover.startTime}
            defaultCrew={popover.crew}
            onDraft={onDraft}
            onCancel={closePopover}
            onCreated={(j) => {
              closePopover();
              setMessage('Evenimentul a fost adăugat.');
              flash(`e${j.id}`);
              router.refresh();
            }}
          />
        </PopoverShell>
      )}

      {popover?.type === 'off' && (
        <OffPopover anchor={popover.anchor} from={popover.from} to={popover.to} today={today} onClose={closePopover} onSaved={(n) => (closePopover(), setMessage(n), router.refresh())} />
      )}

      {popover?.type === 'offItem' && (
        <PopoverShell
          anchor={popover.anchor}
          onClose={closePopover}
          width={300}
          title={`${names[popover.off.slug]} nu poate`}
          footer={popover.off.slug === myId ? <RemoveOff off={popover.off} onDone={(n) => (closePopover(), setMessage(n), router.refresh())} /> : null}
        >
          <p className="pop__when">{fmtDayLong(popover.off.day)}</p>
          {popover.off.note && <p>{popover.off.note}</p>}
          {popover.off.slug !== myId && <p className="adm-muted adm-small">Doar {names[popover.off.slug]} își poate scoate ziua, din contul echipei.</p>}
        </PopoverShell>
      )}
    </div>
  );
}

// Pe scurt despre un eveniment sau o întâlnire. Restul (și ștergerea) e în fișa lui.
function ItemPopover({ anchor, item, names, myId, now, onClose }) {
  const look = lookFor(item, now);
  if (item.meeting) {
    const m = item.meeting;
    return (
      <PopoverShell
        anchor={anchor}
        onClose={onClose}
        accent={look.accent}
        title={`Întâlnire cu ${m.name}`}
        footer={
          <Link href={m.href} className="btn btn--small">
            Deschide evenimentul
          </Link>
        }
      >
        <p className="pop__when">
          {fmtDayLong(m.day)}, {m.time}
        </p>
        {m.phone && (
          <p>
            <a href={`tel:${m.phone.replace(/\s/g, '')}`}>{m.phone}</a>
          </p>
        )}
      </PopoverShell>
    );
  }
  const e = item.event;
  return (
    <PopoverShell
      anchor={anchor}
      onClose={onClose}
      accent={look.accent}
      title={e.title}
      footer={
        <Link href={e.href} className="btn btn--small">
          Deschide evenimentul
        </Link>
      }
    >
      <p className="pop__when">
        {fmtDayLong(e.date)}
        {!item.allDay && `, de la ${hm(item.start)}`}
        <span className="sch-status" style={{ '--s': look.accent }}>
          {look.label}
        </span>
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
        {(e.clientName || e.clientPhone) && (
          <>
            <dt>Contact</dt>
            <dd>
              {e.clientName} {e.clientPhone && <a href={`tel:${e.clientPhone.replace(/\s/g, '')}`}>{e.clientPhone}</a>}
            </dd>
          </>
        )}
        <dt>Echipa</dt>
        <dd>{e.crew.map((s) => `${names[s] || s}${s === myId ? ' (tu)' : ''}`).join(', ') || 'nimeni încă'}</dd>
      </dl>
    </PopoverShell>
  );
}

// „Nu pot”: o zi sau o perioadă, cu un motiv dacă vrei. Doar pentru tine.
function OffPopover({ anchor, from, to, today, onClose, onSaved }) {
  const [a, setA] = useState(from < today ? today : from);
  const [b, setB] = useState(to < today ? today : to);
  const [note, setNote] = useState('');
  const [state, setState] = useState({ busy: false, error: '' });
  async function save(ev) {
    ev.preventDefault();
    setState({ busy: true, error: '' });
    const res = await fetch('/api/team/days-off', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ from: a, to: b < a ? a : b, note }) });
    const j = await res.json().catch(() => ({}));
    if (!res.ok) return setState({ busy: false, error: j.error || 'Nu s-a putut salva.' });
    onSaved(j.added === 1 ? 'Ziua a fost pusă.' : `Am pus ${j.added} zile.`);
  }
  return (
    <PopoverShell anchor={anchor} onClose={onClose} width={340} title="Nu pot" dirty={Boolean(note)}>
      <form className="sch-offform" onSubmit={save}>
        <div className="adm-fields">
          <label className="field">
            <span>De pe</span>
            <input type="date" required min={today} value={a} onChange={(e) => (setA(e.target.value), e.target.value > b && setB(e.target.value))} />
          </label>
          <label className="field">
            <span>Până pe</span>
            <input type="date" required min={a} value={b} onChange={(e) => setB(e.target.value)} />
          </label>
          <label className="field field--all">
            <span>Motiv (dacă vrei)</span>
            <input maxLength={80} value={note} onChange={(e) => setNote(e.target.value)} placeholder="ex. concediu, examen" />
          </label>
        </div>
        <FormFoot
          state={state}
          left={
            <button type="button" className="adm-link" onClick={onClose}>
              Renunță
            </button>
          }
        >
          <button className="btn btn--small" type="submit" disabled={state.busy}>
            {state.busy ? 'Se salvează…' : 'Salvează'}
          </button>
        </FormFoot>
      </form>
    </PopoverShell>
  );
}

function RemoveOff({ off, onDone }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  return (
    <>
      {error && <span className="adm-error adm-small">{error}</span>}
      <button
        type="button"
        className="btn btn--small btn--ghost"
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          const res = await fetch(`/api/team/days-off/${off.id}`, { method: 'DELETE' });
          const j = await res.json().catch(() => ({}));
          if (!res.ok) {
            setBusy(false);
            return setError(j.error || 'Nu s-a putut scoate.');
          }
          onDone('Ziua a fost scoasă.');
        }}
      >
        {busy ? 'Se scoate…' : 'Scoate ziua'}
      </button>
    </>
  );
}
