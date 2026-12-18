// Zilele în care cineva din echipă nu poate. Le pune fiecare pentru el, din zona echipei.
// Boss-ul le vede când alege cine merge la un eveniment, alături de evenimentele din aceeași zi.

import { getDb, now } from './db.js';

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const MAX_RANGE = 62;

function addDays(day, n) {
  const d = new Date(`${day}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

const toDayOff = (r) => ({ id: Number(r.id), slug: r.member_slug, day: r.day, note: r.note });

// Zilele libere de azi încolo, pentru un om sau pentru toți.
export async function getDaysOff({ slug, from } = {}) {
  const db = await getDb();
  const where = [];
  const params = [];
  if (slug) {
    where.push('member_slug = ?');
    params.push(slug);
  }
  if (from) {
    where.push('day >= ?');
    params.push(from);
  }
  const rows = await db.all(`SELECT * FROM days_off${where.length ? ` WHERE ${where.join(' AND ')}` : ''} ORDER BY day, member_slug`, params);
  return rows.map(toDayOff);
}

// Un interval (de la, până la), o zi pe rând. Zilele deja puse rămân cum erau.
export async function addDaysOff(slug, from, to, note, today) {
  if (!DAY.test(from || '') || (to && !DAY.test(to))) return { error: 'Alege ziua.' };
  const end = to || from;
  if (end < from) return { error: '„Până la” e înainte de „de la”.' };
  if (from < today) return { error: 'Alege o zi de azi încolo.' };
  const days = [];
  for (let d = from; d <= end; d = addDays(d, 1)) {
    days.push(d);
    if (days.length > MAX_RANGE) return { error: `Cel mult ${MAX_RANGE} de zile odată.` };
  }
  const db = await getDb();
  const at = now();
  await db.tx(async (t) => {
    for (const d of days) {
      await t.run('INSERT INTO days_off (member_slug, day, note, created_at) VALUES (?, ?, ?, ?) ON CONFLICT (member_slug, day) DO NOTHING', [slug, d, note, at]);
    }
  });
  return { added: days.length };
}

export async function removeDayOff(slug, id) {
  const db = await getDb();
  const r = await db.get('SELECT * FROM days_off WHERE id = ?', [Number(id)]);
  if (!r) return { error: 'Ziua nu există.', status: 404 };
  if (r.member_slug !== slug) return { error: 'Poți scoate doar zilele tale.', status: 403 };
  await db.run('DELETE FROM days_off WHERE id = ?', [Number(id)]);
  return { ok: true, day: r.day };
}

// Tot ce ocupă echipa de azi încolo: zilele libere și evenimentele programate.
// Formularele boss-ului verifică în browser, pentru data aleasă, cine e prins.
export async function getSchedule(today) {
  const db = await getDb();
  const [off, events] = await Promise.all([
    getDaysOff({ from: today }),
    db.all("SELECT id, title, event_date, crew FROM events WHERE status = 'programat' AND event_date >= ? ORDER BY event_date", [today]),
  ]);
  return {
    daysOff: off.map(({ slug, day, note }) => ({ slug, day, note })),
    events: events.map((e) => {
      let crew = [];
      try {
        crew = JSON.parse(e.crew);
      } catch {}
      return { id: Number(e.id), title: e.title, date: e.event_date, crew };
    }),
  };
}
