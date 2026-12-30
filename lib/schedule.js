// Ce trimite serverul calendarului: evenimentele zilelor de pe ecran, zilele în care oamenii nu pot,
// întâlnirile cu clienții și câte evenimente are fiecare zi a anului, pentru punctele din „Sari la o zi”.

import { getDb } from './db.js';
import { getMembers } from './store.js';
import { getEvents } from './events.js';
import { getDaysOff } from './availability.js';
import { missingInfo } from './status.js';
import { rangeFor, addDays, PERSON_COLOR } from './calendar.js';

const parse = (s, fallback) => {
  try {
    return JSON.parse(s);
  } catch {
    return fallback;
  }
};

// Echipa. Și cei scoși, ca evenimentele vechi să-și păstreze coloana.
async function people() {
  const all = await getMembers({ withRemoved: true });
  return all.map((m) => ({ slug: m.slug, name: m.name, role: m.role, removed: m.removed, color: PERSON_COLOR }));
}

// Ce știe calendarul despre un eveniment. Fără bani; la fel pentru boss și echipă.
function slim(e, zone, today) {
  return {
    id: e.id,
    date: e.date,
    title: e.title,
    type: e.type,
    arriveTime: e.arriveTime,
    startTime: e.startTime,
    location: e.location,
    status: e.status,
    missing: missingInfo(e, today),
    address: e.address,
    crew: e.crew,
    clientName: e.clientName,
    clientPhone: e.clientPhone,
    contract: Boolean(e.contractId),
    href: `${zone === 'boss' ? '/boss' : '/echipa'}/evenimente/${e.id}`,
  };
}

// Pentru fiecare zi a anului următor: câte evenimente sunt și cine e la ele.
async function busyMap(today) {
  const from = addDays(today, -31);
  const to = addDays(today, 400);
  const db = await getDb();
  const events = await db.all("SELECT event_date, crew FROM events WHERE state <> 'anulat' AND event_date >= ? AND event_date <= ?", [from, to]);
  const map = {};
  for (const e of events) {
    const b = (map[e.event_date] ||= { n: 0, by: [] });
    b.n++;
    for (const s of parse(e.crew, [])) if (!b.by.includes(s)) b.by.push(s);
  }
  return map;
}

export async function getScheduleData({ zone, view, day, today }) {
  const { from, to } = rangeFor(view, day);
  const db = await getDb();
  const [team, events, off, busy, meetings] = await Promise.all([
    people(),
    getEvents({ from, to, limit: 2000 }),
    getDaysOff({ from }),
    busyMap(today),
    db.all(
      "SELECT l.id, l.client_name, l.phone, l.meeting_at, (SELECT MAX(e.id) FROM events e WHERE e.lead_id = l.id) AS event_id FROM leads l WHERE l.meeting_at >= ? AND l.meeting_at < ? AND l.status <> 'pierdut' ORDER BY l.meeting_at",
      [from, `${addDays(to, 1)}`]
    ),
  ]);
  return {
    zone,
    view,
    day,
    today,
    from,
    to,
    people: team,
    events: events.map((e) => slim(e, zone, today)),
    daysOff: off.filter((o) => o.day <= to).map(({ id, slug, day: d, note }) => ({ id, slug, day: d, note })),
    meetings: meetings.map((m) => ({ leadId: Number(m.id), name: m.client_name, phone: m.phone, day: m.meeting_at.slice(0, 10), time: m.meeting_at.slice(11, 16), href: `${zone === 'boss' ? '/boss' : '/echipa'}/evenimente/${m.event_id}` })),
    busy,
  };
}
