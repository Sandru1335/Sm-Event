// Ce trimite serverul calendarului: evenimentele zilelor de pe ecran, zilele în care oamenii nu pot,
// întâlnirile cu clienții (doar boss-ul) și o hartă a ocupării pe un an, pentru „Cine e liber”.

import { getDb } from './db.js';
import { getMembers } from './store.js';
import { getEvents } from './events.js';
import { getDaysOff } from './availability.js';
import { fetchRange, addDays, PERSON_COLOR } from './calendar.js';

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

// Ce vede fiecare zonă despre un eveniment. Echipa nu vede nimic despre bani; boss-ul ajunge la fișa evenimentului.
function slim(e, zone) {
  return {
    id: e.id,
    date: e.date,
    title: e.title,
    type: e.type,
    arriveTime: e.arriveTime,
    startTime: e.startTime,
    endTime: e.endTime,
    location: e.location,
    status: e.status,
    crew: e.crew,
    clientName: e.clientName,
    clientPhone: e.clientPhone,
    contract: Boolean(e.contractId),
    href: zone === 'boss' ? `/boss/clienti/${e.leadId}` : `/echipa/evenimente/${e.id}`,
    sheet: zone === 'team' ? `/echipa/evenimente/${e.id}/fisa` : '',
  };
}

// Pentru fiecare zi a anului următor: cine e la un eveniment, cine nu poate și câte evenimente sunt.
async function busyMap(today) {
  const from = addDays(today, -31);
  const to = addDays(today, 400);
  const db = await getDb();
  const [events, off] = await Promise.all([
    db.all("SELECT event_date, crew FROM events WHERE state <> 'anulat' AND event_date >= ? AND event_date <= ?", [from, to]),
    getDaysOff({ from }),
  ]);
  const map = {};
  const day = (d) => (map[d] ||= { n: 0, by: [], off: [] });
  for (const e of events) {
    const b = day(e.event_date);
    b.n++;
    for (const s of parse(e.crew, [])) if (!b.by.includes(s)) b.by.push(s);
  }
  for (const o of off) if (o.day <= to) day(o.day).off.push(o.slug);
  return map;
}

export async function getScheduleData({ zone, view, day, today }) {
  const { from, to } = fetchRange(view, day);
  const db = await getDb();
  const [team, events, off, busy, meetings] = await Promise.all([
    people(),
    getEvents({ from, to, limit: 2000 }),
    getDaysOff({ from }),
    busyMap(today),
    zone === 'boss'
      ? db.all(
          "SELECT id, client_name, phone, meeting_at FROM leads WHERE meeting_at >= ? AND meeting_at < ? AND status <> 'pierdut' ORDER BY meeting_at",
          [from, `${addDays(to, 1)}`]
        )
      : [],
  ]);
  return {
    zone,
    view,
    day,
    today,
    from,
    to,
    people: team,
    events: events.map((e) => slim(e, zone)),
    daysOff: off.filter((o) => o.day <= to).map(({ id, slug, day: d, note }) => ({ id, slug, day: d, note })),
    meetings: meetings.map((m) => ({ leadId: Number(m.id), name: m.client_name, phone: m.phone, day: m.meeting_at.slice(0, 10), time: m.meeting_at.slice(11, 16), href: `/boss/clienti/${m.id}` })),
    busy,
  };
}
