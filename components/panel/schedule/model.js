// Din datele serverului în blocurile calendarului: fiecare eveniment primește început și sfârșit (Date, ora României),
// coloanele oamenilor lui și culoarea. Un eveniment fără oră e „toată ziua”; unul care se termină după miezul nopții
// trece în ziua următoare.

import { NO_CREW, addDays } from '@/lib/calendar';

export const MEET_COL = { id: '__intalniri', name: 'Întâlniri cu clienții', color: '#f3f1fa' };
export const DEFAULT_HOURS = 5;

export const at = (day, time = '00:00') => new Date(`${day}T${time}:00`);
export const dayOf = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const hm = (d) => `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;

export function eventItem(e) {
  const allDay = !e.startTime;
  const start = at(e.date, e.startTime || '00:00');
  let end;
  if (allDay) end = at(addDays(e.date, 1));
  else if (e.endTime) {
    end = at(e.date, e.endTime);
    if (end <= start) end = at(addDays(e.date, 1), e.endTime);
  } else end = new Date(start.getTime() + DEFAULT_HOURS * 3600_000);
  return {
    id: `e${e.id}`,
    title: e.title,
    start,
    end,
    allDay,
    resourceId: e.crew.length ? e.crew : [NO_CREW.slug],
    event: e,
    status: e.status,
  };
}

export function meetingItem(m) {
  const start = at(m.day, m.time || '10:00');
  return {
    id: `m${m.leadId}`,
    title: `Întâlnire: ${m.name}`,
    start,
    end: new Date(start.getTime() + 45 * 60_000),
    allDay: false,
    resourceId: [MEET_COL.id],
    meeting: m,
    status: 'programat',
  };
}

// Ziua (text) din fiecare zi atinsă de un bloc: unul de la 22:00 la 02:00 apare în ambele zile.
export function daysOfItem(it) {
  const out = [dayOf(it.start)];
  const last = new Date(it.end.getTime() - 1);
  for (let d = addDays(out[0], 1); d <= dayOf(last); d = addDays(d, 1)) out.push(d);
  return it.allDay ? out.slice(0, 1) : out;
}
