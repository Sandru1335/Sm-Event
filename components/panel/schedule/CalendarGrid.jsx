'use client';

// Grila cu ore pentru Zi și Săptămână, luată de la clinică (src/features/scheduling/CalendarGrid.tsx):
// react-big-calendar cu trage-și-lasă. În Zi, câte o coloană pe om (la clinică, pe medic); în Săptămână,
// zilele. Blocurile se mută cu mouse-ul, un clic pe gol pornește un eveniment nou, iar ținând mouse-ul pe un bloc
// apar detaliile. Înălțimea orelor: rotița peste coloana orelor, Ctrl (sau ⌘) + rotița oriunde, ori două degete
// (trackpad sau telefon). Se ține minte în browser.

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Calendar as BigCalendar, dateFnsLocalizer } from 'react-big-calendar';
import withDragAndDrop from 'react-big-calendar/lib/addons/dragAndDrop';
import 'react-big-calendar/lib/css/react-big-calendar.css';
import 'react-big-calendar/lib/addons/dragAndDrop/styles.css';
import './calendar.css';
import { format, parse, startOfWeek, getDay, differenceInMinutes, isSameDay } from 'date-fns';
import { ro } from 'date-fns/locale';
import { placeBeside, rectOf } from './PopoverShell';
import { lookFor } from './colors';
import { dayOf, hm } from './model';
import { fmtDayLong } from '@/lib/calendar';
import { plural } from '@/lib/dates';

const localizer = dateFnsLocalizer({
  format,
  parse,
  startOfWeek: () => startOfWeek(new Date(), { weekStartsOn: 1 }),
  getDay,
  locales: { ro },
});

// Ceasul de 24 de ore peste tot.
const formats = {
  timeGutterFormat: 'HH:mm',
  eventTimeRangeFormat: ({ start }) => format(start, 'HH:mm'),
  selectRangeFormat: ({ start }) => format(start, 'HH:mm'),
  dayFormat: 'EEE d',
  weekdayFormat: 'EEE',
  dayHeaderFormat: 'EEEE d MMMM',
};

// Înălțimea unei ore, în pixeli.
const HOUR = { min: 26, max: 170, start: 56, key: 'sm.cal.hour' };

function useHourZoom(ref) {
  const [px, setPx] = useState(() => {
    try {
      const v = Number(window.localStorage.getItem(HOUR.key));
      return v >= HOUR.min && v <= HOUR.max ? v : HOUR.start;
    } catch {
      return HOUR.start;
    }
  });
  const cur = useRef(px);

  useLayoutEffect(() => {
    const root = ref.current;
    if (!root) return;
    root.style.setProperty('--cal-hour', `${cur.current}px`);
    const scroller = () => root.querySelector('.rbc-time-content');
    let timer = 0;
    // Ora de sub mouse (sau dintre degete) rămâne pe loc cât timp se mărește.
    function zoom(factor, clientY) {
      const box = scroller();
      if (!box) return;
      const before = cur.current;
      // Ziua întreagă umple mereu ecranul: sub atât n-are rost să scadă.
      const min = Math.max(HOUR.min, Math.floor(box.clientHeight / 24));
      const next = Math.min(HOUR.max, Math.max(min, before * factor));
      if (Math.abs(next - before) < 0.01) return;
      const y = clientY - box.getBoundingClientRect().top;
      const top = (box.scrollTop + y) * (next / before) - y;
      cur.current = next;
      root.style.setProperty('--cal-hour', `${next}px`);
      box.scrollTop = top;
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        setPx(next);
        try {
          window.localStorage.setItem(HOUR.key, String(Math.round(next)));
        } catch {
          // Navigare privată: doar nu se ține minte.
        }
      }, 120);
    }
    function onWheel(e) {
      if (!(e.ctrlKey || e.metaKey || e.target.closest?.('.rbc-time-gutter'))) return;
      e.preventDefault();
      const d = Math.max(-60, Math.min(60, e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY));
      zoom(Math.exp(-d * (e.ctrlKey ? 0.01 : 0.0025)), e.clientY);
    }
    const gap = (t) => Math.abs(t[0].clientY - t[1].clientY) || 1;
    let pinch = 0;
    function onTouch(e) {
      if (e.touches.length !== 2) return void (pinch = 0);
      if (e.type === 'touchmove' && pinch) {
        e.preventDefault();
        zoom(Math.max(gap(e.touches), 40) / Math.max(pinch, 40), (e.touches[0].clientY + e.touches[1].clientY) / 2);
      }
      pinch = gap(e.touches);
    }
    // Safari pe Mac: două degete pe trackpad vin ca „gesture”, nu ca rotiță.
    let scale = 1;
    function onGesture(e) {
      if (pinch) return;
      e.preventDefault();
      if (e.type === 'gesturechange') zoom(e.scale / scale, e.clientY);
      scale = e.type === 'gesturestart' ? 1 : e.scale;
    }
    const list = [
      ['wheel', onWheel],
      ['touchstart', onTouch],
      ['touchmove', onTouch],
      ['touchend', onTouch],
      ['gesturestart', onGesture],
      ['gesturechange', onGesture],
    ];
    for (const [t, f] of list) root.addEventListener(t, f, { passive: false });
    return () => {
      window.clearTimeout(timer);
      for (const [t, f] of list) root.removeEventListener(t, f);
    };
  }, [ref]);
  return px;
}

const DRAFT_ID = '__draft__';
const DnDCalendar = withDragAndDrop(BigCalendar);

function EventChip({ event, pxPerMin, onHover, names }) {
  if (event.off) {
    return (
      <div className="cal-chip" title={event.title}>
        <p className="cal-line">{event.title}</p>
      </div>
    );
  }
  const minutes = Math.max(0, differenceInMinutes(event.end, event.start));
  const oneLine = event.allDay || minutes * pxPerMin < 34;
  const time = format(event.start, 'HH:mm');
  const e = event.event;
  const data = {
    'data-draft': event.draft ? '1' : undefined,
    'data-item-id': event.draft ? DRAFT_ID : event.id,
  };
  return (
    <div {...data} className="cal-chip" onMouseEnter={(ev) => !event.draft && onHover(event, ev.currentTarget)} onMouseLeave={() => onHover(null, null)} onMouseDown={() => onHover(null, null)}>
      {oneLine ? (
        <p className="cal-line">
          <span className="cal-b">{event.title}</span>
          {!event.allDay && <span className="cal-soft">, {time}</span>}
        </p>
      ) : (
        <div className="cal-lines">
          <p className="cal-line cal-b">{event.title}</p>
          <p className="cal-line cal-soft">{time}</p>
          {e?.location && <p className="cal-line">{e.location}</p>}
          {e?.crew?.length > 0 && <p className="cal-line cal-soft">{e.crew.map((s) => names[s] || s).join(', ')}</p>}
        </div>
      )}
    </div>
  );
}

// Detaliile la trecerea cu mouse-ul, ca o zi plină să se poată citi fără clic pe fiecare bloc.
function HoverCard({ item, rect, now, names }) {
  const ref = useRef(null);
  const [pos, setPos] = useState(null);
  useLayoutEffect(() => {
    const h = ref.current?.offsetHeight ?? 160;
    const p = placeBeside({ x: rect.left + rect.width / 2, y: rect.top, rect }, 280, h);
    setPos({ left: p.left, top: p.top });
  }, [rect]);
  const look = lookFor(item, now);
  const e = item.event;
  return createPortal(
    <div ref={ref} role="tooltip" className="cal-hover" style={{ left: pos?.left ?? rect.right, top: pos?.top ?? rect.top, visibility: pos ? 'visible' : 'hidden' }}>
      <div className="cal-hover__head">
        <span style={{ background: look.accent }} />
        <div>
          <p className="cal-b">{item.title}</p>
          <p className="adm-muted adm-small">
            {fmtDayLong(dayOf(item.start))}
            {!item.allDay && `, de la ${hm(item.start)}`}
          </p>
        </div>
      </div>
      <div className="cal-hover__body">
        <p>
          <span style={{ color: look.accent, fontWeight: 600 }}>{look.label}</span>
        </p>
        {e?.location && <p>{e.location}</p>}
        {e && <p>{e.crew.length ? e.crew.map((s) => names[s] || s).join(', ') : 'Fără echipă'}</p>}
        {e?.clientName && <p className="adm-muted">{e.clientName}</p>}
      </div>
    </div>,
    document.body,
  );
}

export default function CalendarGrid({
  view,
  date,
  onNavigate,
  columns,
  items,
  cancelled = [],
  draft,
  now,
  scrollHour = 13,
  onSelectSlot,
  onSelectItem,
  onItemDrop,
  onHeaderClick,
  offOn,
  highlightedId,
  names,
}) {
  const root = useRef(null);
  const pxPerMin = useHourZoom(root) / 60;
  const showResources = view === 'day' && columns.length > 0;
  const weekPersonId = view === 'week' && columns.length === 1 ? columns[0]?.id : undefined;

  const events = useMemo(() => {
    const list = [...items];
    if (draft) list.push({ id: DRAFT_ID, title: draft.title, start: draft.start, end: draft.end, allDay: false, resourceId: [draft.personId], draft: true });
    return list;
  }, [items, draft]);

  // Se deschide pe după-amiază și seară, când sunt evenimentele.
  const scrollTo = useMemo(() => new Date(1970, 0, 1, scrollHour, 0, 0), [scrollHour]);

  const [hover, setHover] = useState(null);
  const hoverTimer = useRef(null);
  const handleHover = useCallback((item, el) => {
    if (hoverTimer.current) window.clearTimeout(hoverTimer.current);
    if (!item || !el || !item.event) {
      setHover(null);
      return;
    }
    hoverTimer.current = window.setTimeout(() => {
      const rect = rectOf(el.closest('.rbc-event') ?? el);
      if (rect) setHover({ item, rect });
    }, 450);
  }, []);
  useEffect(
    () => () => {
      if (hoverTimer.current) window.clearTimeout(hoverTimer.current);
    },
    [],
  );

  // Aceleași componente cât timp nu se schimbă datele. Altfel, la fiecare trecere cu mouse-ul blocurile s-ar
  // reconstrui, iar un clic început pe unul s-ar pierde.
  const headerClick = useRef(onHeaderClick);
  headerClick.current = onHeaderClick;
  const today = dayOf(now);
  const components = useMemo(
    () => ({
      resourceHeader: ({ resource }) => {
        const off = resource.person && offOn(resource.id, dayOf(date));
        const count = resource.count ?? 0;
        const sub = off ? 'nu poate' : count ? plural(count, 'eveniment', 'evenimente') : resource.person ? 'liber' : '';
        return (
          <button type="button" className="cal-res" onClick={() => headerClick.current?.(resource.id)} title={resource.person ? 'Vezi săptămâna lui' : undefined}>
            <span className="cal-res__name">{resource.name}</span>
            <span className={`cal-res__sub${off ? ' is-leave' : ''}`}>{sub}</span>
          </button>
        );
      },
      week: {
        header: ({ date: d }) => {
          const isToday = dayOf(d) === today;
          return (
            <span className="cal-dayhead">
              <span className={isToday ? 'is-today' : undefined}>{format(d, 'EEE', { locale: ro })}</span>
              <b className={isToday ? 'is-today' : undefined}>{format(d, 'd')}</b>
            </span>
          );
        },
      },
      event: ({ event }) => <EventChip event={event} pxPerMin={pxPerMin} onHover={handleHover} names={names} />,
    }),
    [pxPerMin, names, offOn, date, today, handleHover],
  );

  // Biblioteca pune roluri de tabel pe rândul „toată ziua”, dar fără tabel în jur, iar cititoarele de ecran se încurcă.
  useEffect(() => {
    root.current?.querySelectorAll('.rbc-allday-cell, .rbc-allday-cell [role]').forEach((el) => el.removeAttribute('role'));
  });

  const minWidth = showResources && columns.length > 1 ? 64 + columns.length * 168 : undefined;
  const editable = (ev) => Boolean(ev.event) && (['draft', 'neconfirmat', 'confirmat'].includes(ev.event.status));

  // Rândul „toată ziua” ia loc doar când are ce arăta; gol, rămâne o dungă pe care poți trage.
  const bare = !events.some((e) => e.allDay);
  return (
    <div ref={root} className={`rbc-scheduling-grid is-${view}${bare ? ' is-bare' : ''}`} style={minWidth ? { minWidth } : undefined}>
      <DnDCalendar
        localizer={localizer}
        culture="ro"
        formats={formats}
        events={events}
        backgroundEvents={cancelled}
        startAccessor="start"
        endAccessor="end"
        allDayAccessor="allDay"
        resourceAccessor="resourceId"
        resources={showResources ? columns : undefined}
        resourceIdAccessor="id"
        resourceTitleAccessor="name"
        view={view}
        onView={() => undefined}
        date={date}
        onNavigate={onNavigate}
        views={['day', 'week']}
        toolbar={false}
        step={30}
        timeslots={2}
        showMultiDayTimes
        scrollToTime={scrollTo}
        dayLayoutAlgorithm="no-overlap"
        selectable
        resizable={false}
        draggableAccessor={editable}
        onSelectSlot={(slot) => {
          const personId = slot.resourceId ?? weekPersonId ?? null;
          const point = slot.box ? { x: slot.box.clientX, y: slot.box.clientY } : slot.bounds ? { x: slot.bounds.right, y: slot.bounds.top } : { x: window.innerWidth / 2, y: window.innerHeight / 3 };
          setHover(null);
          onSelectSlot({
            start: slot.start,
            end: slot.end,
            personId,
            allDay: differenceInMinutes(slot.end, slot.start) >= 1440 || (slot.slots?.length === 1 && !slot.box && hm(slot.start) === '00:00'),
            anchor: point,
          });
        }}
        onSelectEvent={(ev, e) => {
          setHover(null);
          if (ev.draft) return;
          const target = e.target;
          onSelectItem(ev, { x: e.clientX || window.innerWidth / 2, y: e.clientY || window.innerHeight / 3, rect: rectOf(target?.closest?.('.rbc-event')) });
        }}
        onEventDrop={({ event, start, resourceId, isAllDay }) => {
          if (!event.event) return;
          onItemDrop(event, start, resourceId ?? null, Boolean(isAllDay));
        }}
        onDragStart={() => setHover(null)}
        eventPropGetter={(ev) => {
          if (ev.draft) return { className: 'cal-event-draft' };
          if (ev.off) return { className: 'cal-off' };
          if (ev.status === 'anulat') {
            const look = lookFor(ev, now);
            return { className: 'cal-event-cancelled', style: { '--bg': look.bg, color: look.text } };
          }
          const look = lookFor(ev, now);
          return {
            className: `cal-event${highlightedId === ev.id ? ' rbc-event-flash' : ''}${look.outline ? ' cal-event-outline' : ''}${look.dashed ? ' cal-event-dashed' : ''}`,
            style: { '--bg': look.bg, color: look.text, '--c': look.accent },
          };
        }}
        slotPropGetter={(slotDate, resourceId) => {
          const personId = view === 'day' ? resourceId : weekPersonId;
          const classes = [];
          if (personId && offOn(personId, dayOf(slotDate))) classes.push('rbc-slot-leave');
          if (slotDate.getTime() < now.getTime() && isSameDay(slotDate, now)) classes.push('rbc-slot-past');
          return classes.length ? { className: classes.join(' ') } : {};
        }}
        components={components}
      />
      {hover && <HoverCard item={hover.item} rect={hover.rect} now={now} names={names} />}
    </div>
  );
}
