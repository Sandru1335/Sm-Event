// Depozitul: echipamentele și ce pleacă la fiecare eveniment (încărcarea în Vivaro).
// Un echipament are o cantitate (ex. 8 moving heads la fel). La aceeași dată, aceeași bucată nu poate pleca la două evenimente.

import { getDb, now } from './db.js';
import { chargeDepreciation } from './finance.js';

export const GEAR_CATEGORIES = [
  ['sunet', 'Sunet'],
  ['lumini', 'Lumini'],
  ['dj', 'DJ'],
  ['efecte', 'Efecte'],
  ['scena', 'Scenă și structuri'],
  ['cabluri', 'Cabluri și curent'],
  ['altele', 'Altele'],
];
export const GEAR_CATEGORY_LABEL = Object.fromEntries(GEAR_CATEGORIES);

// `money`: prețul de achiziție îl vede doar boss-ul.
export function toEquipment(r, { money = false } = {}) {
  const e = {
    id: Number(r.id),
    name: r.name,
    category: r.category,
    qty: Number(r.qty),
    serial: r.serial,
    location: r.location,
    notes: r.notes,
    active: Boolean(Number(r.active)),
    updatedAt: r.updated_at,
  };
  e.usable = e.qty;
  if (money) {
    e.purchaseDate = r.purchase_date || '';
    e.purchasePrice = Number(r.purchase_price || 0);
  }
  return e;
}

const WITH_COUNTS = 'SELECT e.* FROM equipment e';

export async function getEquipment({ includeInactive = false, money = false } = {}) {
  const db = await getDb();
  const rows = await db.all(`${WITH_COUNTS} ${includeInactive ? '' : 'WHERE e.active = 1'} ORDER BY e.category, e.name, e.id`);
  return rows.map((r) => toEquipment(r, { money }));
}

export async function getEquipmentItem(id, { money = false } = {}) {
  const db = await getDb();
  const r = await db.get(`${WITH_COUNTS} WHERE e.id = ?`, [Number(id)]);
  return r ? toEquipment(r, { money }) : null;
}

const FIELDS = {
  name: 'name',
  category: 'category',
  qty: 'qty',
  serial: 'serial',
  location: 'location',
  notes: 'notes',
  active: 'active',
  purchaseDate: 'purchase_date',
  purchasePrice: 'purchase_price',
};
const toCol = (k, v) => (k === 'active' ? (v ? 1 : 0) : k === 'purchaseDate' ? v || null : v);

export async function createEquipment(f) {
  const db = await getDb();
  const at = now();
  const keys = Object.keys(FIELDS).filter((k) => f[k] !== undefined);
  const row = await db.get(
    `INSERT INTO equipment (${keys.map((k) => FIELDS[k]).join(', ')}, created_at, updated_at)
     VALUES (${keys.map(() => '?').join(', ')}, ?, ?) RETURNING id`,
    [...keys.map((k) => toCol(k, f[k])), at, at]
  );
  return Number(row.id);
}

export async function updateEquipment(id, f) {
  const db = await getDb();
  return db.tx(async (t) => {
    const cur = await t.get(`${WITH_COUNTS} WHERE e.id = ?`, [Number(id)]);
    if (!cur) return { error: 'Echipamentul nu există.', status: 404 };
    const keys = Object.keys(FIELDS).filter((k) => f[k] !== undefined);
    if (!keys.length) return { error: 'Nimic de schimbat.', status: 400 };
    await t.run(`UPDATE equipment SET ${keys.map((k) => `${FIELDS[k]} = ?`).join(', ')}, updated_at = ? WHERE id = ?`, [
      ...keys.map((k) => toCol(k, f[k])),
      now(),
      Number(id),
    ]);
    return { item: toEquipment(await t.get(`${WITH_COUNTS} WHERE e.id = ?`, [Number(id)]), { money: true }) };
  });
}

// ── Disponibilitate ──
// Bucăți rezervate la alte evenimente programate în aceeași zi.
async function reservedOn(q, date, excludeEventId) {
  if (!date) return {};
  const rows = await q.all(
    `SELECT g.equipment_id AS id, SUM(g.qty) AS n
     FROM event_gear g JOIN events ev ON ev.id = g.event_id
     WHERE ev.event_date = ? AND ev.state <> 'anulat' AND ev.id <> ?
     GROUP BY g.equipment_id`,
    [date, Number(excludeEventId || 0)]
  );
  return Object.fromEntries(rows.map((r) => [Number(r.id), Number(r.n)]));
}

// Pentru fiecare echipament: câte bucăți are, câte sunt luate la alte evenimente din ziua aceea, câte rămân.
export async function availabilityOn(date, excludeEventId, q) {
  const db = q || (await getDb());
  const [items, reserved] = await Promise.all([
    db.all(`${WITH_COUNTS} WHERE e.active = 1`).then((rows) => rows.map((r) => toEquipment(r))),
    reservedOn(db, date, excludeEventId),
  ]);
  const out = {};
  for (const e of items) {
    const r = reserved[e.id] || 0;
    out[e.id] = { usable: e.usable, reserved: r, free: Math.max(0, e.usable - r) };
  }
  return out;
}

// ── Încărcarea pentru un eveniment ──
const toGear = (r) => ({
  equipmentId: Number(r.equipment_id),
  name: r.name,
  category: r.category,
  qty: Number(r.qty),
  loaded: Boolean(Number(r.loaded)),
  returned: Boolean(Number(r.returned)),
});

export async function getGear(eventId, q) {
  const db = q || (await getDb());
  const rows = await db.all(
    `SELECT g.*, e.name, e.category FROM event_gear g JOIN equipment e ON e.id = g.equipment_id
     WHERE g.event_id = ? ORDER BY g.sort, e.category, e.name`,
    [Number(eventId)]
  );
  return rows.map(toGear);
}

// Ce lipsește la un eveniment: rezervat mai mult decât a rămas (de exemplu după ce s-a micșorat cantitatea în depozit).
export async function gearShortages(eventId, date, q) {
  const db = q || (await getDb());
  const [gear, avail] = await Promise.all([getGear(eventId, db), availabilityOn(date, eventId, db)]);
  return gear
    .filter((g) => g.qty > (avail[g.equipmentId]?.free ?? 0))
    .map((g) => ({ ...g, free: avail[g.equipmentId]?.free ?? 0, missing: g.qty - (avail[g.equipmentId]?.free ?? 0) }));
}

// Primește lista întreagă: [{ equipmentId, qty, loaded, returned }].
// O cantitate care crește peste ce a rămas liber în ziua aceea e refuzată. Cele deja rezervate rămân.
export async function setGear(eventId, list) {
  const db = await getDb();
  return db.tx(async (t) => {
    const ev = await t.get('SELECT id, event_date, state FROM events WHERE id = ?', [Number(eventId)]);
    if (!ev) return { error: 'Evenimentul nu există.', status: 404 };
    const before = Object.fromEntries((await getGear(eventId, t)).map((g) => [g.equipmentId, g.qty]));
    const avail = await availabilityOn(ev.event_date, ev.id, t);
    const names = Object.fromEntries((await t.all('SELECT id, name, active FROM equipment')).map((r) => [Number(r.id), r]));
    const seen = new Set();
    for (const g of list) {
      const item = names[g.equipmentId];
      if (!item) return { error: 'Un echipament din listă nu există.', status: 400 };
      if (seen.has(g.equipmentId)) return { error: `${item.name} apare de două ori.`, status: 400 };
      seen.add(g.equipmentId);
      const grows = g.qty > (before[g.equipmentId] || 0);
      if (grows && !Number(item.active)) return { error: `${item.name} nu mai e în folosință.`, status: 400 };
      if (grows && ev.state !== 'anulat' && g.qty > (avail[g.equipmentId]?.free ?? 0)) {
        const free = avail[g.equipmentId]?.free ?? 0;
        return { error: `${item.name}: ${free ? `mai sunt libere doar ${free}` : 'nu mai e nicio bucată liberă'} în ziua aceea.`, status: 409 };
      }
    }
    await t.run('DELETE FROM event_gear WHERE event_id = ?', [ev.id]);
    let sort = 0;
    for (const g of list) {
      await t.run('INSERT INTO event_gear (event_id, equipment_id, qty, loaded, returned, sort) VALUES (?, ?, ?, ?, ?, ?)', [
        ev.id,
        g.equipmentId,
        g.qty,
        g.loaded ? 1 : 0,
        g.returned ? 1 : 0,
        (sort += 10),
      ]);
    }
    await t.run('UPDATE events SET updated_at = ? WHERE id = ?', [now(), ev.id]);
    if (ev.state === 'confirmat' && ev.event_date && ev.event_date < now().slice(0, 10)) await chargeDepreciation(t, ev.id);
    return { gear: await getGear(ev.id, t) };
  });
}

// Evenimentele la care pleacă un echipament, de azi încolo.
export async function upcomingUse(equipmentId, today) {
  const db = await getDb();
  return db.all(
    `SELECT ev.id, ev.title, ev.event_date AS date, g.qty FROM event_gear g JOIN events ev ON ev.id = g.event_id
     WHERE g.equipment_id = ? AND ev.state <> 'anulat' AND ev.event_date >= ? ORDER BY ev.event_date LIMIT 20`,
    [Number(equipmentId), today]
  ).then((rows) => rows.map((r) => ({ id: Number(r.id), title: r.title, date: r.date, qty: Number(r.qty) })));
}
