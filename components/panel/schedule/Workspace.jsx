'use client';

// Calendarul Sound Masters, luat aproape la fel din programatorul clinicii
// (my_clinic, src/features/scheduling/SchedulingWorkspace.tsx): bara cu Astăzi, săgeți și data pe care apeși
// ca să sari la o zi; vederile Zi, Săptămână, Lună, Listă; filtrul pe oameni; „Cine e liber” (la clinică
// „Locuri libere”) cu „Următoarea sâmbătă liberă”; „+ Eveniment”; setările de afișare; maximizare.
// Medicii devin oamenii echipei, programările devin evenimente, concediul devine „nu pot”.
// Oricine (boss sau echipă) apasă pe o zi sau pe o oră liberă și completează direct evenimentul nou.
// Fără oră aleasă, evenimentul pornește la 17:00. Culoarea spune statusul: confirmat, neconfirmat, anulat.
// Boss-ul mută și lungește evenimentele cu mouse-ul. Fiecare om din echipă își pune zilele în care nu poate
// trăgând peste mai multe zile, sau din „Nu pot”.

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { VIEWS, NO_CREW, rangeFor, rangeLabel, step, addDays, weekday, freeOn, fmtDayLong, isDay } from '@/lib/calendar';
import { ConfirmProvider, useConfirm } from './Confirm';
import PopoverShell, { anchorFrom } from './PopoverShell';
import DateJump from './DateJump';
import PeopleFilter from './PeopleFilter';
import ViewOptions from './ViewOptions';
import EventsList from './EventsList';
import { MonthOverview, VisitLine } from './Overviews';
import { MEET_COL, at, dayOf, hm, eventItem, meetingItem, daysOfItem } from './model';
import { lookFor, LEGEND } from './colors';
import NewEventForm from '../NewEventForm';

const CalendarGrid = dynamic(() => import('./CalendarGrid'), { ssr: false, loading: () => <p className="adm-muted sch-loading">Se încarcă calendarul…</p> });

const GRID_VIEW = { zi: 'day', saptamana: 'week' };
const DRAFT_SELECTOR = '[data-draft="1"]';
const EVENING = 18;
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

function SchedulingWorkspace({ data, base, myId = null, explicitView = false, newEvent = null }) {
  const router = useRouter();
  const confirm = useConfirm();
  const { zone, view, day, today, people, events, daysOff, meetings, busy } = data;
  const isBoss = zone === 'boss';
  const canAdd = Boolean(newEvent);
  const canOff = !isBoss && Boolean(myId);
  const api = isBoss ? '/api/boss' : '/api/team';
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
  const [showFree, setShowFree] = useState(false);
  const [maximized, setMaximized] = useState(false);
  const [density, setDensity] = useState('normal');
  const [showCancelled, setShowCancelled] = useState(false);
  const [selectedIds, setSelectedIds] = useState(isBoss ? null : myId ? [myId] : null);
  const [showOff, setShowOff] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  const [mobileIndex, setMobileIndex] = useState(0);
  const [message, setMessage] = useState('');
  const [pendingOpen, setPendingOpen] = useState(null);

  const go = useCallback(
    (d, v = view, replace = false) => {
      const url = `${base}?zi=${d}&vedere=${v}`;
      replace ? router.replace(url, { scroll: false }) : router.push(url, { scroll: false });
    },
    [base, view, router]
  );
  const setView = (v) => {
    writeStore(`${storeKey}.view`, v);
    go(day, v);
  };

  // Setările de afișare, ținute minte în browser. Pe telefon ziua pornește ca listă.
  useEffect(() => {
    setDensity(readStore(`${storeKey}.density`, 'normal'));
    setShowCancelled(readStore(`${storeKey}.cancelled`, false));
    const saved = readStore(`${storeKey}.people`, undefined);
    if (saved !== undefined) setSelectedIds(saved);
    const mq = window.matchMedia('(max-width: 767px)');
    const sync = () => setIsMobile(mq.matches);
    sync();
    mq.addEventListener('change', sync);
    if (!explicitView) {
      const wanted = readStore(`${storeKey}.view`, null) || (mq.matches ? 'lista' : 'zi');
      if (wanted !== view) go(day, wanted, true);
    }
    // Deschis dintr-un link (?deschide=e12): arată evenimentul.
    const open = new URLSearchParams(window.location.search).get('deschide');
    if (open) setPendingOpen(open);
    return () => mq.removeEventListener('change', sync);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function changeDensity(next) {
    setDensity(next);
    writeStore(`${storeKey}.density`, next);
  }
  function changeShowCancelled(next) {
    setShowCancelled(next);
    writeStore(`${storeKey}.cancelled`, next);
  }
  function changeSelected(next) {
    setSelectedIds(next);
    setMobileIndex(0);
    writeStore(`${storeKey}.people`, next);
  }
  const flash = (id) => {
    setHighlightedId(id);
    window.setTimeout(() => setHighlightedId(null), 3200);
  };

  // ── oamenii (coloanele) ──
  const names = useMemo(() => Object.fromEntries([...people.map((p) => [p.slug, p.name]), [NO_CREW.slug, NO_CREW.name], [MEET_COL.id, 'boss']]), [people]);
  const colors = useMemo(() => Object.fromEntries([...people.map((p) => [p.slug, p.color]), [NO_CREW.slug, NO_CREW.color], [MEET_COL.id, MEET_COL.color]]), [people]);

  const allItems = useMemo(() => {
    const list = events.map((e) => eventItem(patches[e.id] ? { ...e, ...patches[e.id] } : e));
    if (isBoss) list.push(...meetings.map(meetingItem));
    return list;
  }, [events, meetings, patches, isBoss]);

  const dayCounts = useMemo(() => {
    const map = {};
    for (const it of allItems) {
      if (it.status === 'anulat' || !daysOfItem(it).includes(day)) continue;
      for (const r of it.resourceId) map[r] = (map[r] || 0) + 1;
    }
    return map;
  }, [allItems, day]);

  const columns = useMemo(() => {
    const cols = people
      .filter((p) => !p.removed || allItems.some((it) => it.resourceId.includes(p.slug)))
      .map((p) => ({ id: p.slug, name: p.name, color: p.color, person: true, count: dayCounts[p.slug] || 0 }));
    if (isBoss) cols.push({ id: NO_CREW.slug, name: NO_CREW.name, color: NO_CREW.color, count: dayCounts[NO_CREW.slug] || 0 });
    return cols;
  }, [people, allItems, dayCounts, isBoss]);

  const selection = useMemo(() => {
    if (!selectedIds) return null;
    const known = selectedIds.filter((id) => columns.some((c) => c.id === id));
    return known.length ? known : null;
  }, [selectedIds, columns]);

  const offMap = useMemo(() => {
    const map = {};
    for (const o of daysOff) (map[`${o.slug}|${o.day}`] = o);
    return map;
  }, [daysOff]);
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
    if (isBoss && selection === null && allItems.some((it) => it.meeting && daysOfItem(it).includes(day))) cols.push({ ...MEET_COL, count: dayCounts[MEET_COL.id] || 0 });
    return cols;
  }, [chosen, hiddenOff, isBoss, selection, allItems, day, dayCounts]);
  // Telefonul: câte un om pe rând în vederea Zi.
  const gridColumns = useMemo(() => (view === 'zi' && isMobile && visibleCols.length > 1 ? [visibleCols[mobileIndex % visibleCols.length]] : visibleCols), [view, isMobile, visibleCols, mobileIndex]);
  const gridIds = useMemo(() => new Set(gridColumns.map((c) => c.id)), [gridColumns]);
  const visibleIds = useMemo(() => new Set(visibleCols.map((c) => c.id)), [visibleCols]);

  const onScreen = (it, ids) => it.resourceId.some((r) => ids.has(r)) || (it.meeting && ids.has(MEET_COL.id)) || (it.meeting && selection === null);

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
          color: colors[o.slug],
          status: 'off',
        })),
    [daysOff, names, colors]
  );

  const gridItems = useMemo(
    () => [...allItems.filter((it) => it.status !== 'anulat' && onScreen(it, gridIds)), ...offItems.filter((it) => gridIds.has(it.off.slug))],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [allItems, offItems, gridIds, selection]
  );
  const gridCancelled = useMemo(() => (showCancelled ? allItems.filter((it) => it.status === 'anulat' && onScreen(it, gridIds)) : []), [showCancelled, allItems, gridIds]); // eslint-disable-line react-hooks/exhaustive-deps
  const listItems = useMemo(() => allItems.filter((it) => (showCancelled || it.status !== 'anulat') && onScreen(it, visibleIds)), [allItems, visibleIds, showCancelled]); // eslint-disable-line react-hooks/exhaustive-deps

  const weekOnePerson = view === 'saptamana' && visibleCols.filter((c) => c.person).length === 1 && visibleCols.length === 1;

  // „Cine e liber”: pentru fiecare om și zi de pe ecran fără alt eveniment și fără „nu pot”, seara e verde.
  const candidates = useMemo(() => chosen.filter((c) => c.person).map((c) => c.id), [chosen]);
  const freeFor = useCallback((d) => freeOn(busy, d, candidates), [busy, candidates]);
  const freeBlocks = useMemo(() => {
    if (!showFree || !GRID_VIEW[view]) return [];
    const { from, to } = rangeFor(view, day);
    const out = [];
    for (let d = from; d <= to; d = addDays(d, 1)) {
      if (d < today) continue;
      for (const c of gridColumns) {
        if (!c.person || (view === 'saptamana' && gridColumns.length > 1)) continue;
        if (!freeOn(busy, d, [c.id]).length) continue;
        out.push({ id: `free-${c.id}-${d}`, title: 'Liber', start: at(d, `${EVENING}:00`), end: at(addDays(d, 1)), allDay: false, resourceId: [c.id], personId: c.id, free: true });
      }
    }
    return out;
  }, [showFree, view, day, today, gridColumns, busy]);

  // „Următoarea sâmbătă liberă” (la clinică „Următoarea zi cu loc liber”): oamenii arătați sunt toți liberi.
  function nextFreeSaturday() {
    const need = candidates.length;
    if (!need) return;
    for (let d = addDays(day < today ? today : day, 1), i = 0; i < 400; d = addDays(d, 1), i++) {
      if (weekday(d) === 5 && freeFor(d).length === need) {
        setShowFree(true);
        go(d, view === 'lista' ? 'zi' : view);
        return;
      }
    }
    setMessage('Nicio sâmbătă liberă pentru toți în următoarele 400 de zile.');
  }

  // Deschide evenimentul din link după ce e pe ecran.
  useEffect(() => {
    if (!pendingOpen) return;
    const found = allItems.find((it) => it.id === pendingOpen);
    if (!found) return;
    setPendingOpen(null);
    setPopover({ type: 'item', anchor: { x: window.innerWidth / 2 - 170, y: 120 }, item: found });
  }, [pendingOpen, allItems]);

  // ── mutat și lungit cu mouse-ul (boss) ──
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

  async function handleDrop(item, start, end, targetId, toAllDay) {
    if (!isBoss || !item.event) return;
    const e = item.event;
    let crew = e.crew;
    if (view === 'zi' && targetId && !item.resourceId.includes(targetId) && targetId !== MEET_COL.id) {
      if (e.crew.length > 1) {
        setMessage(`„${e.title}” are mai mulți oameni: am mutat doar ora. Echipa o schimbi din fișa evenimentului.`);
      } else crew = targetId === NO_CREW.slug ? [] : [targetId];
    }
    const d = dayOf(start);
    const changes = toAllDay ? { date: d, startTime: '', endTime: '' } : { date: d, startTime: hm(start), endTime: hm(end) };
    if (crew !== e.crew) changes.crew = crew;
    const w = warningsFor(crew, d, e.id);
    if (w.length && !(await confirm({ title: 'Muți totuși evenimentul?', body: w.map((x) => <p key={x}>{x}</p>), confirmLabel: 'Mută', cancelLabel: 'Renunță' }))) return;
    if (await patchEvent(item, changes)) setMessage('Evenimentul a fost mutat.');
  }
  async function handleResize(item, start, end) {
    if (!isBoss || !item.event) return;
    if (await patchEvent(item, { date: dayOf(start), startTime: hm(start), endTime: hm(end) })) setMessage('Ora a fost schimbată.');
  }

  // ── clic pe o zi sau pe o oră liberă: evenimentul nou, cu blocul desenat în grilă ──
  // Fără oră (vederea Lună, „toată ziua”, butonul, tasta N) pornește la 17:00.
  function openBooking({ personId, start, end, anchor }) {
    if (!canAdd) return;
    const crew = personId && personId !== NO_CREW.slug && personId !== MEET_COL.id ? [personId] : [];
    const s = start;
    const e = end && end - s >= 30 * 60_000 ? end : new Date(s.getTime() + 5 * 3600_000);
    setDraft({ start: s, end: e, personId: crew[0] || NO_CREW.slug, title: 'Eveniment nou' });
    setPopover({ type: 'book', anchor: { ...anchor, selector: DRAFT_SELECTOR }, day: dayOf(s), startTime: hm(s), endTime: end ? hm(e) : '', crew });
  }
  const bookDay = (d, anchor, personId = null) => openBooking({ personId, start: at(d, DEFAULT_START), end: null, anchor });
  function openOff(from, to, anchor) {
    if (!canOff) return;
    setDraft(null);
    setPopover({ type: 'off', anchor, from, to: to || from });
  }
  function handleSelectSlot({ start, end, personId, dragged, allDay, anchor }) {
    if (start < at(today)) return setMessage('Ziua a trecut.');
    const last = dayOf(new Date(end.getTime() - 1));
    // Tras peste mai multe zile: o perioadă în care nu poți (echipa).
    if (canOff && last > dayOf(start)) return openOff(dayOf(start), last, anchor);
    if (allDay || (!dragged && hm(start) === '00:00' && end - start >= 86400_000)) return bookDay(dayOf(start), anchor, personId);
    openBooking({ personId, start, end: dragged ? end : null, anchor });
  }
  function pickDays(from, to, anchor) {
    if (from !== to && canOff) return openOff(from, to, anchor);
    bookDay(from, anchor, myId && selection?.length === 1 ? selection[0] : null);
  }
  function handleNew() {
    const d = day < today ? today : day;
    const personId = selection?.length === 1 ? selection[0] : null;
    if (canAdd) bookDay(d, { x: window.innerWidth / 2 - 280, y: 96 }, personId);
  }
  const onDraft = useCallback(({ date, startTime, endTime, crew, title }) => {
    if (!isDay(date)) return;
    const s = at(date, startTime || DEFAULT_START);
    let e = endTime ? at(date, endTime) : new Date(s.getTime() + 5 * 3600_000);
    if (e <= s) e = new Date(e.getTime() + 86400_000);
    setDraft({ start: s, end: e, personId: crew[0] || NO_CREW.slug, title: title || 'Eveniment nou' });
  }, []);

  const closePopover = useCallback(() => {
    setPopover(null);
    setDraft(null);
  }, []);

  // Tastatura, ca la clinică: T azi, N nou, D/W/M/L vederile, ← → înapoi/înainte, Esc iese din maximizare.
  useEffect(() => {
    function onKey(e) {
      if (isTyping(e.target) || popover || e.metaKey || e.ctrlKey || e.altKey || document.querySelector('.sm-confirm, .jump-panel')) return;
      const key = e.key.toLowerCase();
      if (e.key === 'Escape') return setMaximized(false);
      if (key === 't') go(today);
      else if (key === 'n') handleNew();
      else if (key === 'd' || key === 'z') setView('zi');
      else if (key === 'w' || key === 's') setView('saptamana');
      else if (key === 'm') setView('luna');
      else if (key === 'l') setView('lista');
      else if (e.key === 'ArrowLeft') go(step(view, day, -1));
      else if (e.key === 'ArrowRight') go(step(view, day, 1));
      else return;
      e.preventDefault();
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view, day, popover, visibleCols, today]);

  // Telefonul: glisezi stânga-dreapta ca să schimbi omul în vederea Zi.
  const touchStart = useRef(null);
  function onTouchStart(e) {
    const t = e.touches[0];
    touchStart.current = { x: t.clientX, y: t.clientY };
  }
  function onTouchEnd(e) {
    const s = touchStart.current;
    touchStart.current = null;
    if (!s || !isMobile || view !== 'zi' || visibleCols.length < 2) return;
    const t = e.changedTouches[0];
    const dx = t.clientX - s.x;
    if (Math.abs(dx) < 60 || Math.abs(t.clientY - s.y) > 40) return;
    const n = visibleCols.length;
    setMobileIndex((i) => (i + (dx < 0 ? 1 : -1) + n) % n);
  }

  useEffect(() => {
    if (!message) return;
    const t = window.setTimeout(() => setMessage(''), 5000);
    return () => window.clearTimeout(t);
  }, [message]);

  const colorOfItem = (it) => (it.resourceId && !it.event && !it.meeting ? colors[it.resourceId[0]] || NO_CREW.color : lookFor(it, now).accent);
  const itemsByDay = useMemo(() => {
    const map = {};
    for (const it of allItems) {
      if ((!showCancelled && it.status === 'anulat') || !onScreen(it, visibleIds)) continue;
      for (const d of daysOfItem(it).slice(0, 1)) (map[d] ||= []).push(it);
    }
    for (const list of Object.values(map)) list.sort((a, b) => a.start - b.start);
    return map;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [allItems, visibleIds, showCancelled, selection]);
  const offByDay = useMemo(() => {
    const map = {};
    for (const o of daysOff) if (visibleIds.has(o.slug) && names[o.slug]) (map[o.day] ||= []).push(o);
    return map;
  }, [daysOff, visibleIds, names]);

  const label = rangeLabel(view, day);
  const mobilePerson = view === 'zi' && isMobile && visibleCols.length > 1 ? gridColumns[0] : null;
  const gridDate = at(day, '12:00');

  return (
    <div className={`sch${maximized ? ' sch--max' : ''}`}>
      <div className="sch-bar">
        <div className="sch-bar__nav">
          <button type="button" className="btn btn--small btn--ghost" onClick={() => go(today)} title="Astăzi (T)">
            Astăzi
          </button>
          <button type="button" className="sch-arrow" onClick={() => go(step(view, day, -1))} aria-label="Înapoi" title="Înapoi (←)">
            ‹
          </button>
          <button type="button" className="sch-arrow" onClick={() => go(step(view, day, 1))} aria-label="Înainte" title="Înainte (→)">
            ›
          </button>
          <DateJump label={label} day={day} today={today} busy={busy} people={selection} onPick={(d) => go(d)} />
        </div>

        <div className="sch-bar__tools">
          <button type="button" className={`chip${showFree ? ' chip--free' : ''}`} aria-pressed={showFree} onClick={() => setShowFree((v) => !v)} title="Arată cine e liber">
            Cine e liber
          </button>
          {showFree && (
            <button type="button" className="adm-link adm-small sch-nextfree" onClick={nextFreeSaturday}>
              Următoarea sâmbătă liberă →
            </button>
          )}
          {canOff && (
            <button type="button" className="btn btn--small btn--ghost" onClick={() => openOff(day < today ? today : day, day < today ? today : day, { x: window.innerWidth / 2 - 170, y: 96 })}>
              Nu pot
            </button>
          )}
          {canAdd && (
            <button type="button" className="btn btn--small" onClick={handleNew} title="Eveniment nou (N)">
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
          <ViewOptions density={density} onDensity={changeDensity} showCancelled={showCancelled} onShowCancelled={changeShowCancelled} />
          <button
            type="button"
            className="sch-icon sch-maxbtn"
            onClick={() => setMaximized(!maximized)}
            aria-label={maximized ? 'Revino la afișarea normală' : 'Maximizează calendarul'}
            title={maximized ? 'Revino (Esc)' : 'Maximizează calendarul'}
          >
            {maximized ? '⤡' : '⤢'}
          </button>
        </div>
      </div>

      <div className="sch-filterrow">
        {columns.length > 1 && <PeopleFilter columns={columns} selected={selection} onChange={changeSelected} myId={myId} offIds={view === 'zi' ? offToday : undefined} />}
          {hiddenOff.length > 0 && (
            <button type="button" className="sch-offnote" onClick={() => setShowOff(true)}>
              Nu pot: {hiddenOff.map((c) => c.name).join(', ')} · arată
            </button>
          )}
        <ul className="sch-legend" aria-label="Culorile">
          {LEGEND.filter((l) => isBoss || !l.outline).map((l) => (
            <li key={l.label}>
              <span className="sch-dot" style={{ background: l.outline ? 'transparent' : l.accent, boxShadow: l.outline ? `inset 0 0 0 2px ${l.accent}` : undefined }} />
              {l.label}
            </li>
          ))}
        </ul>
      </div>

      {canOff && (
        <p className="adm-muted adm-small sch-hint">Apeși pe o zi ca să pui un eveniment. Tragi peste mai multe zile (sau „Nu pot”) ca să-ți pui zilele în care nu poți; apeși pe „nu poate” ca să-l scoți.</p>
      )}

      <div className="sch-body" aria-live="polite">
        {view === 'lista' ? (
          <EventsList items={listItems} names={names} colorOf={colorOfItem} now={now} withMeetings={isBoss} onSelect={(it, e) => setPopover({ type: 'item', anchor: e?.clientX ? anchorFrom(e) : { x: window.innerWidth / 2 - 170, y: 120 }, item: it })} />
        ) : view === 'luna' ? (
          <MonthOverview
            day={day}
            today={today}
            itemsByDay={itemsByDay}
            offByDay={offByDay}
            colorOf={colorOfItem}
            names={names}
            freeOn={showFree ? (d) => (d >= today ? freeFor(d) : null) : null}
            onPickDays={pickDays}
            onOpenDay={(d) => go(d, 'zi')}
            onOpenItem={(it, anchor) => setPopover({ type: 'item', anchor, item: it })}
            onOpenOff={(o, anchor) => setPopover({ type: 'offItem', anchor, off: o })}
            onShowMore={(d, anchor) => setPopover({ type: 'day', anchor, day: d })}
            myId={myId}
          />
        ) : (
          <>
            {weekOnePerson && (
              <p className="sch-strip">
                <span className="sch-dot" style={{ background: visibleCols[0]?.color }} />
                Săptămâna lui <b>{visibleCols[0]?.name}</b>
              </p>
            )}
            {mobilePerson && (
              <div className="sch-mobileperson">
                <button type="button" aria-label="Omul anterior" onClick={() => setMobileIndex((i) => (i - 1 + visibleCols.length) % visibleCols.length)}>
                  ‹
                </button>
                <p>
                  <span className="sch-dot" style={{ background: mobilePerson.color }} />
                  {mobilePerson.name}
                  <span className="adm-muted">
                    {(mobileIndex % visibleCols.length) + 1}/{visibleCols.length}
                  </span>
                </p>
                <button type="button" aria-label="Omul următor" onClick={() => setMobileIndex((i) => (i + 1) % visibleCols.length)}>
                  ›
                </button>
              </div>
            )}
            <div className="sch-gridwrap" onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
              <CalendarGrid
                view={GRID_VIEW[view]}
                date={gridDate}
                onNavigate={(d) => go(dayOf(d))}
                columns={gridColumns}
                items={gridItems}
                cancelled={gridCancelled}
                freeBlocks={freeBlocks}
                draft={draft && (gridIds.has(draft.personId) || view === 'saptamana') ? draft : null}
                now={now}
                density={density}
                canEdit={isBoss}
                canSelect={canAdd || canOff}
                onSelectSlot={handleSelectSlot}
                onSelectItem={(it, anchor) => setPopover(it.off ? { type: 'offItem', anchor, off: it.off } : { type: 'item', anchor, item: it })}
                onItemDrop={handleDrop}
                onItemResize={handleResize}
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
          </>
        )}
      </div>

      {message && (
        <p className="sch-toast" role="status">
          {message}
        </p>
      )}

      {popover?.type === 'day' && (
        <PopoverShell anchor={popover.anchor} onClose={closePopover} width={320} title={<span className="pop__cap">{fmtDayLong(popover.day)}</span>}
          footer={
            <>
              {canAdd && popover.day >= today && (
                <button type="button" className="adm-link adm-small" onClick={() => bookDay(popover.day, popover.anchor)}>
                  + Eveniment
                </button>
              )}
              <button type="button" className="btn btn--small" onClick={() => (closePopover(), go(popover.day, 'zi'))}>
                Deschide ziua
              </button>
            </>
          }
        >
          <div className="sch-items">
            {(itemsByDay[popover.day] || []).length === 0 && <p className="adm-muted adm-small">Niciun eveniment.</p>}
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
          {popover.day >= today && candidates.length > 0 && (
            <p className="adm-small pop__free">
              <span className="adm-muted">Liberi: </span>
              {freeFor(popover.day).map((s) => names[s]).join(', ') || 'nimeni'}
            </p>
          )}
        </PopoverShell>
      )}

      {popover?.type === 'item' && (
        <ItemPopover
          anchor={popover.anchor}
          item={popover.item}
          isBoss={isBoss}
          api={api}
          names={names}
          myId={myId}
          now={now}
          onClose={closePopover}
          onDeleted={(title) => (closePopover(), setMessage(`„${title}” a fost șters.`), router.refresh())}
        />
      )}

      {popover?.type === 'book' && canAdd && (
        <PopoverShell
          anchor={popover.anchor}
          onClose={closePopover}
          width={560}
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
            api={api}
            defaultDate={popover.day}
            defaultStartTime={popover.startTime}
            defaultEndTime={popover.endTime}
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

      {popover?.type === 'off' && <OffPopover anchor={popover.anchor} from={popover.from} to={popover.to} today={today} onClose={closePopover} onSaved={(n) => (closePopover(), setMessage(n), router.refresh())} />}

      {popover?.type === 'offItem' && (
        <PopoverShell
          anchor={popover.anchor}
          onClose={closePopover}
          width={300}
          accent={colors[popover.off.slug]}
          title={`${names[popover.off.slug]} nu poate`}
          footer={
            popover.off.slug === myId ? (
              <RemoveOff off={popover.off} onDone={(n) => (closePopover(), setMessage(n), router.refresh())} />
            ) : null
          }
        >
          <p className="pop__when">{fmtDayLong(popover.off.day)}</p>
          {popover.off.note && <p>{popover.off.note}</p>}
          {popover.off.slug !== myId && <p className="adm-muted adm-small">Doar {names[popover.off.slug]} își poate scoate ziua.</p>}
        </PopoverShell>
      )}
    </div>
  );
}

// Detaliile unui eveniment (AppointmentPopover la clinică), cu ștergerea (boss și echipă, doar fără contract).
function ItemPopover({ anchor, item, isBoss, api, names, myId, now, onClose, onDeleted }) {
  const confirm = useConfirm();
  const [state, setState] = useState({ busy: false, error: '' });
  if (item.meeting) {
    const m = item.meeting;
    return (
      <PopoverShell anchor={anchor} onClose={onClose} accent="#ffffff" title={`Întâlnire cu ${m.name}`}
        footer={
          <Link href={m.href} className="btn btn--small">
            Deschide fișa evenimentului
          </Link>
        }
      >
        <p className="pop__when">
          {fmtDayLong(m.day)} · {m.time}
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
  const look = lookFor(item, now);
  const open = isBoss ? 'Deschide fișa evenimentului' : 'Deschide evenimentul';

  async function remove() {
    const ok = await confirm({
      title: 'Ștergi evenimentul?',
      body: <p>„{e.title}” dispare din calendar și din Evenimente, cu tot ce s-a scris la el. Nu se poate da înapoi.</p>,
      confirmLabel: 'Șterge',
      cancelLabel: 'Renunță',
    });
    if (!ok) return;
    setState({ busy: true, error: '' });
    const res = await fetch(`${api}/events/${e.id}`, { method: 'DELETE' });
    const j = await res.json().catch(() => ({}));
    if (!res.ok) return setState({ busy: false, error: j.error || 'Nu s-a putut șterge.' });
    onDeleted(e.title);
  }

  return (
    <PopoverShell
      anchor={anchor}
      onClose={onClose}
      accent={look.accent}
      title={e.title}
      headerActions={
        <Link href={e.href} className="pop__icon" title={open} aria-label={open}>
          ✎
        </Link>
      }
      footer={
        <>
          {!e.contract && (
            <button type="button" className="adm-link adm-small pop__delete" onClick={remove} disabled={state.busy}>
              {state.busy ? 'Se șterge…' : 'Șterge'}
            </button>
          )}
          {e.sheet && (
            <Link href={e.sheet} className="btn btn--small btn--ghost">
              Fișa A4
            </Link>
          )}
          <Link href={e.href} className="btn btn--small">
            {open}
          </Link>
        </>
      }
    >
      <p className="pop__when">
        {fmtDayLong(e.date)}
        {!item.allDay && ` · ${hm(item.start)} – ${hm(item.end)}`}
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
        {e.clientName && (
          <>
            <dt>Contact</dt>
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
      {e.contract && <p className="adm-muted adm-small">Are contract, deci nu se șterge. Dacă nu mai are loc, pune-l pe „Anulat” din fișă.</p>}
      {isBoss && (e.status === 'confirmat' || e.status === 'neconfirmat') && <p className="adm-muted adm-small">Îl muți trăgându-l în calendar, în vederea Zi sau Săptămână.</p>}
      {state.error && <p className="adm-error adm-small">{state.error}</p>}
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
        <div className="adm-grid">
          <label className="field">
            <span>De pe</span>
            <input type="date" required min={today} value={a} onChange={(e) => (setA(e.target.value), e.target.value > b && setB(e.target.value))} />
          </label>
          <label className="field">
            <span>Până pe</span>
            <input type="date" required min={a} value={b} onChange={(e) => setB(e.target.value)} />
          </label>
          <label className="field field--wide">
            <span>Motiv (dacă vrei)</span>
            <input maxLength={80} value={note} onChange={(e) => setNote(e.target.value)} placeholder="ex. concediu, examen" />
          </label>
        </div>
        <div className="adm-row">
          <button className="btn btn--small" type="submit" disabled={state.busy}>
            {state.busy ? 'Se salvează…' : 'Salvează'}
          </button>
          <button type="button" className="adm-link" onClick={onClose}>
            Renunță
          </button>
          {state.error && <span className="adm-error adm-small">{state.error}</span>}
        </div>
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
