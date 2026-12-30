// Din datele serverului în blocurile calendarului: fiecare eveniment primește început și sfârșit (Date, ora României),
// coloanele oamenilor lui și culoarea. Când se termină nu ne interesează: blocul are mereu aceeași lungime,
// cât să încapă titlul, și nu trece de miezul nopții. Un eveniment fără oră e „toată ziua”.

import { NO_CREW, addDays } from '@/lib/calendar';

export const MEET_COL = { id: '__intalniri', name: 'Întâlniri cu clienții', color: '#1c6d79' };
const BLOCK_HOURS = 3;

export const at = (day, time = '00:00') => new Date(`${day}T${time}:00`);
export const dayOf = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const hm = (d) => `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;

export const blockEnd = (start) => new Date(Math.min(start.getTime() + BLOCK_HOURS * 3600_000, at(dayOf(start), '23:59').getTime()));

export function eventItem(e) {
  const allDay = !e.startTime;
  const start = at(e.date, e.startTime || '00:00');
  return {
    id: `e${e.id}`,
    title: e.title,
    start,
    end: allDay ? at(addDays(e.date, 1)) : blockEnd(start),
    allDay,
    resourceId: e.crew.length ? e.crew : [NO_CREW.slug],
    event: e,
    status: e.status,
    missing: e.missing,
  };
}

export function meetingItem(m) {
  const start = at(m.day, m.time || '10:00');
  return {
    id: `m${m.leadId}`,
    title: `Întâlnire: ${m.name}`,
    start,
    end: new Date(start.getTime() + 60 * 60_000),
    allDay: false,
    resourceId: [MEET_COL.id],
    meeting: m,
    status: 'programat',
  };
}
