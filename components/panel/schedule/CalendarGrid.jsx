'use client';

// Grila cu ore pentru Zi și Săptămână, luată de la clinică (src/features/scheduling/CalendarGrid.tsx):
// react-big-calendar cu trage-și-lasă. În Zi, câte o coloană pe om (la clinică, pe medic); în Săptămână,
// zilele. Blocurile se mută și se lungesc cu mouse-ul (doar boss-ul), un clic pe gol pornește un eveniment nou
// (boss) sau „nu pot” (echipa), iar ținând mouse-ul pe un bloc apar detaliile.

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Calendar as BigCalendar, dateFnsLocalizer } from 'react-big-calendar';
import withDragAndDrop from 'react-big-calendar/lib/addons/dragAndDrop';
import 'react-big-calendar/lib/css/react-big-calendar.css';
import 'react-big-calendar/lib/addons/dragAndDrop/styles.css';
import './calendar.css';
import { format, parse, startOfWeek, getDay, differenceInMinutes, isSameDay } from 'date-fns';
import { ro } from 'date-fns/locale';
import { placeBeside, rectOf } from './PopoverShell';
import { lookFor, personLook } from './colors';
import { dayOf, hm } from './model';
import { fmtDayLong } from '@/lib/calendar';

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
  eventTimeRangeFormat: ({ start, end }) => `${format(start, 'HH:mm')} – ${format(end, 'HH:mm')}`,
  selectRangeFormat: ({ start, end }) => `${format(start, 'HH:mm')} – ${format(end, 'HH:mm')}`,
  dayFormat: 'EEE d',
  weekdayFormat: 'EEE',
  dayHeaderFormat: 'EEEE d MMMM',
};

export const PX_PER_HOUR = { compact: 40, normal: 56, large: 84 };
const DRAFT_ID = '__draft__';
const DnDCalendar = withDragAndDrop(BigCalendar);

function EventChip({ event, pxPerMin, onHover, names }) {
  if (event.free) {
    return (
      <div className="cal-chip" data-free="1" title="Liber · apasă ca să-l pui la un eveniment">
        <p className="cal-line">
          <span className="cal-b">Liber</span> {format(event.start, 'HH:mm')}–{format(event.end, 'HH:mm')}
        </p>
      </div>
    );
  }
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
          <p className="cal-line cal-soft">
            {time} – {format(event.end, 'HH:mm')}
          </p>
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
            {!item.allDay && ` · ${hm(item.start)} – ${hm(item.end)}`}
          </p>
        </div>
      </div>
      <div className="cal-hover__body">
        <p>
          <span style={{ color: look.accent, fontWeight: 600 }}>{look.label}</span>
          {e?.type ? ` · ${e.type}` : ''}
        </p>
        {e?.location && <p>{e.location}</p>}
        {e && <p>{e.crew.length ? e.crew.map((s) => names[s] || s).join(', ') : 'Fără echipă'}</p>}
        {e?.clientName && <p className="adm-muted">{e.clientName}</p>}
      </div>
    </div>,
    document.body
  );
}

export default function CalendarGrid({
  view,
  date,
  onNavigate,
  columns,
  items,
  cancelled = [],
  offBlocks = [],
  freeBlocks = [],
  draft,
  colorBy = 'status',
  now,
  density,
  scrollHour = 16,
  canEdit,
  canSelect,
  onSelectSlot,
  onSelectItem,
  onItemDrop,
  onItemResize,
  onHeaderClick,
  offOn,
  highlightedId,
  names,
}) {
  const pxPerMin = PX_PER_HOUR[density] / 60;
  const showResources = view === 'day' && columns.length > 0;
  const weekPersonId = view === 'week' && columns.length === 1 ? columns[0]?.id : undefined;
  const colorOf = useMemo(() => Object.fromEntries(columns.map((c) => [c.id, c.color])), [columns]);

  const events = useMemo(() => {
    const list = [...items];
    if (draft) list.push({ id: DRAFT_ID, title: draft.title, start: draft.start, end: draft.end, allDay: false, resourceId: [draft.personId], draft: true });
    return list;
  }, [items, draft]);
  const background = useMemo(() => [...freeBlocks, ...offBlocks, ...cancelled], [freeBlocks, offBlocks, cancelled]);

  const scrollTo = useMemo(() => {
    const t = new Date(1970, 0, 1, scrollHour, 0, 0);
    if (isSameDay(date, now) && now.getHours() < scrollHour) t.setHours(Math.max(0, now.getHours() - 1));
    return t;
    // Doar când se schimbă ziua, nu în fiecare minut.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [date, view, scrollHour]);

  const [hover, setHover] = useState(null);
  const hoverTimer = useRef(null);
  function handleHover(item, el) {
    if (hoverTimer.current) window.clearTimeout(hoverTimer.current);
    if (!item || !el || !item.event) {
      setHover(null);
      return;
    }
    hoverTimer.current = window.setTimeout(() => {
      const rect = rectOf(el.closest('.rbc-event') ?? el);
      if (rect) setHover({ item, rect });
    }, 450);
  }
  useEffect(
    () => () => {
      if (hoverTimer.current) window.clearTimeout(hoverTimer.current);
    },
    []
  );

  const minWidth = showResources && columns.length > 1 ? 64 + columns.length * 168 : undefined;
  const editable = (ev) => canEdit && Boolean(ev.event) && ev.event.status === 'programat';

  return (
    <div className={`rbc-scheduling-grid rbc-density-${density}`} style={minWidth ? { minWidth } : undefined}>
      <DnDCalendar
        localizer={localizer}
        culture="ro"
        formats={formats}
        events={events}
        backgroundEvents={background}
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
        step={15}
        timeslots={4}
        showMultiDayTimes
        scrollToTime={scrollTo}
        dayLayoutAlgorithm="overlap"
        selectable={canSelect}
        resizable={canEdit}
        draggableAccessor={editable}
        resizableAccessor={(ev) => editable(ev) && !ev.allDay}
        onSelectSlot={(slot) => {
          const personId = slot.resourceId ?? weekPersonId ?? null;
          const point = slot.box ? { x: slot.box.clientX, y: slot.box.clientY } : slot.bounds ? { x: slot.bounds.right, y: slot.bounds.top } : { x: window.innerWidth / 2, y: window.innerHeight / 3 };
          const dragged = slot.action === 'select' && differenceInMinutes(slot.end, slot.start) > 15;
          setHover(null);
          onSelectSlot({ start: slot.start, end: slot.end, personId, dragged, allDay: slot.slots?.length === 1 && slot.action !== 'select' && differenceInMinutes(slot.end, slot.start) >= 1440, anchor: point });
        }}
        onSelectEvent={(ev, e) => {
          setHover(null);
          if (ev.free) {
            onSelectSlot({ start: ev.start, end: ev.end, personId: ev.personId, dragged: true, anchor: { x: e.clientX || window.innerWidth / 2, y: e.clientY || window.innerHeight / 3 } });
            return;
          }
          if (ev.draft) return;
          const target = e.target;
          onSelectItem(ev, { x: e.clientX || window.innerWidth / 2, y: e.clientY || window.innerHeight / 3, rect: rectOf(target?.closest?.('.rbc-event')) });
        }}
        onEventDrop={({ event, start, end, resourceId, isAllDay }) => {
          if (!event.event) return;
          onItemDrop(event, start, end, resourceId ?? null, Boolean(isAllDay));
        }}
        onEventResize={({ event, start, end }) => {
          if (!event.event) return;
          onItemResize(event, start, end);
        }}
        onDragStart={() => setHover(null)}
        eventPropGetter={(ev) => {
          if (ev.draft) return { className: 'cal-event-draft' };
          if (ev.free) return { className: 'cal-free' };
          if (ev.off) return { className: 'cal-off', style: { borderLeftColor: ev.color } };
          if (ev.status === 'anulat') {
            const look = lookFor(ev, now);
            return { className: 'cal-event-cancelled', style: { backgroundColor: look.bg, color: look.text, borderLeft: `4px solid ${look.accent}` } };
          }
          const first = ev.resourceId?.find((s) => colorOf[s]) ?? ev.resourceId?.[0];
          const look = colorBy === 'person' ? personLook(colorOf[first] ?? '#8d8a9e', ev, now) : lookFor(ev, now);
          return {
            className: `cal-event${highlightedId === ev.id ? ' rbc-event-flash' : ''}${look.outline ? ' cal-event-outline' : ''}`,
            style: { backgroundColor: look.bg, color: look.text, borderColor: look.outline ? look.accent : 'transparent', borderLeftColor: look.accent },
          };
        }}
        slotPropGetter={(slotDate, resourceId) => {
          const personId = view === 'day' ? resourceId : weekPersonId;
          const classes = [];
          if (personId && offOn(personId, dayOf(slotDate))) classes.push('rbc-slot-leave');
          if (slotDate.getTime() < now.getTime() && isSameDay(slotDate, now)) classes.push('rbc-slot-past');
          return classes.length ? { className: classes.join(' ') } : {};
        }}
        components={{
          resourceHeader: ({ resource }) => {
            const off = resource.person && offOn(resource.id, dayOf(date));
            const count = resource.count ?? 0;
            const sub = off ? 'Nu poate' : `${count} ${count === 1 ? 'eveniment' : 'evenimente'}`;
            return (
              <button type="button" className="cal-res" onClick={() => onHeaderClick?.(resource.id)} title={resource.person ? 'Vezi săptămâna lui' : undefined}>
                <span className="cal-res__bar" style={{ background: resource.color }} />
                <span className="cal-res__txt">
                  <span className="cal-res__name">{resource.name}</span>
                  <span className={`cal-res__sub${off ? ' is-leave' : ''}`}>{sub}</span>
                </span>
              </button>
            );
          },
          week: {
            header: ({ date: d }) => {
              const today = isSameDay(d, now);
              return (
                <span className="cal-dayhead">
                  <span className={today ? 'is-today' : undefined}>{format(d, 'EEE', { locale: ro })}</span>
                  <b className={today ? 'is-today' : undefined}>{format(d, 'd')}</b>
                </span>
              );
            },
          },
          event: ({ event }) => <EventChip event={event} pxPerMin={pxPerMin} onHover={handleHover} names={names} />,
        }}
      />
      {hover && <HoverCard item={hover.item} rect={hover.rect} now={now} names={names} />}
    </div>
  );
}
