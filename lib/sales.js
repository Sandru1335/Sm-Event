// Pachete (catalogul de prețuri), oferte și contracte. Doar zona boss folosește aceste funcții.

import crypto from 'node:crypto';
import { getDb, now } from './db.js';
import { toLead, getSetting, setSetting } from './store.js';
import { offerTotals } from './money.js';
import { todayInRomania } from './dates.js';
import { createEventFromContract, syncEventWithContract } from './events.js';

export const OFFER_STATUSES = ['ciorna', 'trimisa', 'acceptata', 'refuzata'];
export const CONTRACT_STATUSES = ['in_asteptare', 'semnat', 'anulat'];
export const DEFAULT_SERIES = 'SM-CTR';

// ── Pachete ──
const toPackage = (r) => ({
  id: Number(r.id),
  category: r.category,
  name: r.name,
  description: r.description,
  price: Number(r.price),
  active: Boolean(Number(r.active)),
  sort: Number(r.sort),
});

export async function getPackages({ activeOnly = false } = {}) {
  const db = await getDb();
  const rows = await db.all(`SELECT * FROM packages ${activeOnly ? 'WHERE active = 1' : ''} ORDER BY sort, id`);
  return rows.map(toPackage);
}

export async function createPackage(p) {
  const db = await getDb();
  const max = await db.get('SELECT COALESCE(MAX(sort), 0) AS m FROM packages');
  const row = await db.get(
    'INSERT INTO packages (category, name, description, price, active, sort, updated_at) VALUES (?, ?, ?, ?, 1, ?, ?) RETURNING *',
    [p.category, p.name, p.description || '', p.price || 0, Number(max.m) + 10, now()]
  );
  return toPackage(row);
}

export async function updatePackage(id, p) {
  const db = await getDb();
  const cols = { category: 'category', name: 'name', description: 'description', price: 'price', active: 'active' };
  const sets = [];
  const params = [];
  for (const [k, col] of Object.entries(cols)) {
    if (p[k] === undefined) continue;
    sets.push(`${col} = ?`);
    params.push(k === 'active' ? (p[k] ? 1 : 0) : p[k]);
  }
  if (!sets.length) return null;
  sets.push('updated_at = ?');
  params.push(now(), Number(id));
  const row = await db.get(`UPDATE packages SET ${sets.join(', ')} WHERE id = ? RETURNING *`, params);
  return row ? toPackage(row) : null;
}

// ── Oferte ──
const toItem = (r) => ({
  id: Number(r.id),
  packageId: r.package_id == null ? null : Number(r.package_id),
  category: r.category,
  name: r.name,
  description: r.description,
  qty: Number(r.qty),
  unitPrice: Number(r.unit_price),
});

function toOffer(r, items) {
  const totals = offerTotals(items, Number(r.discount));
  return {
    id: Number(r.id),
    leadId: Number(r.lead_id),
    token: r.token,
    status: r.status,
    dj: r.dj_slug || '',
    djFee: Number(r.dj_fee),
    discount: Number(r.discount),
    advance: Number(r.advance || 0),
    clientNote: r.client_note,
    validUntil: r.valid_until || '',
    createdAt: r.created_at,
    updatedAt: r.updated_at,
    sentAt: r.sent_at || '',
    items,
    ...totals,
  };
}

async function loadOffer(q, row) {
  if (!row) return null;
  const items = (await q.all('SELECT * FROM offer_items WHERE offer_id = ? ORDER BY sort, id', [Number(row.id)])).map(toItem);
  return toOffer(row, items);
}

export async function getOffer(id) {
  const db = await getDb();
  const offer = await loadOffer(db, await db.get('SELECT * FROM offers WHERE id = ?', [Number(id)]));
  if (!offer) return null;
  offer.lead = toLead(await db.get('SELECT * FROM leads WHERE id = ?', [offer.leadId]));
  const c = await db.get('SELECT id, code FROM contracts WHERE offer_id = ?', [offer.id]);
  offer.contract = c ? { id: Number(c.id), code: c.code } : null;
  return offer;
}

// Pentru pagina publică a ofertei: fără onorariul DJ-ului.
export async function getOfferByToken(token) {
  if (!/^[A-Za-z0-9_-]{20,64}$/.test(String(token || ''))) return null;
  const db = await getDb();
  const offer = await loadOffer(db, await db.get('SELECT * FROM offers WHERE token = ?', [token]));
  if (!offer) return null;
  const lead = toLead(await db.get('SELECT * FROM leads WHERE id = ?', [offer.leadId]));
  const { djFee, ...rest } = offer;
  return { ...rest, lead: { name: lead.name, date: lead.date, type: lead.type, location: lead.location, guests: lead.guests } };
}

// Ofertele pentru o listă de cereri: { leadId: [{ id, status, total }] }
export async function offersByLead() {
  const db = await getDb();
  const rows = await db.all(
    `SELECT o.id, o.lead_id, o.status, o.discount,
            COALESCE((SELECT SUM(qty * unit_price) FROM offer_items i WHERE i.offer_id = o.id), 0) AS subtotal,
            c.id AS contract_id, c.code AS contract_code
       FROM offers o LEFT JOIN contracts c ON c.offer_id = o.id
      ORDER BY o.id`
  );
  const map = {};
  for (const r of rows) {
    const subtotal = Number(r.subtotal);
    (map[Number(r.lead_id)] ||= []).push({
      id: Number(r.id),
      status: r.status,
      total: Math.max(0, subtotal - Number(r.discount)),
      contract: r.contract_id ? { id: Number(r.contract_id), code: r.contract_code } : null,
    });
  }
  return map;
}

export async function createOffer(leadId) {
  const db = await getDb();
  return db.tx(async (t) => {
    const lead = await t.get('SELECT * FROM leads WHERE id = ?', [Number(leadId)]);
    if (!lead) return null;
    const at = now();
    const token = crypto.randomBytes(18).toString('base64url');
    const row = await t.get(
      'INSERT INTO offers (lead_id, token, status, dj_slug, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?) RETURNING id',
      [Number(leadId), token, 'ciorna', lead.dj_slug || null, at, at]
    );
    return Number(row.id);
  });
}

// Înlocuiește toate liniile ofertei și câmpurile ei. Oferta acceptată (cu contract) nu se mai schimbă.
export async function saveOffer(id, o) {
  const db = await getDb();
  return db.tx(async (t) => {
    const row = await t.get('SELECT * FROM offers WHERE id = ?', [Number(id)]);
    if (!row) return { error: 'Oferta nu există.', status: 404 };
    if (row.status === 'acceptata') return { error: 'Oferta are deja contract și nu se mai poate schimba.', status: 409 };
    await t.run('UPDATE offers SET dj_slug = ?, dj_fee = ?, discount = ?, advance = ?, client_note = ?, valid_until = ?, updated_at = ? WHERE id = ?', [
      o.dj || null,
      o.djFee,
      o.discount,
      o.advance,
      o.clientNote,
      o.validUntil || null,
      now(),
      Number(id),
    ]);
    await t.run('DELETE FROM offer_items WHERE offer_id = ?', [Number(id)]);
    let sort = 0;
    for (const it of o.items) {
      await t.run(
        'INSERT INTO offer_items (offer_id, package_id, category, name, description, qty, unit_price, sort) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
        [Number(id), it.packageId || null, it.category, it.name, it.description, it.qty, it.unitPrice, (sort += 10)]
      );
    }
    return { offer: await loadOffer(t, await t.get('SELECT * FROM offers WHERE id = ?', [Number(id)])) };
  });
}

// ciorna ↔ trimisa, sau refuzata. „trimisa” mută și cererea pe „ofertă trimisă”.
export async function setOfferStatus(id, status) {
  const db = await getDb();
  return db.tx(async (t) => {
    const row = await t.get('SELECT * FROM offers WHERE id = ?', [Number(id)]);
    if (!row) return { error: 'Oferta nu există.', status: 404 };
    if (row.status === 'acceptata') return { error: 'Oferta are deja contract.', status: 409 };
    const at = now();
    await t.run('UPDATE offers SET status = ?, sent_at = ?, updated_at = ? WHERE id = ?', [
      status,
      status === 'trimisa' ? row.sent_at || at : row.sent_at,
      at,
      Number(id),
    ]);
    if (status === 'trimisa') {
      await t.run("UPDATE leads SET status = 'oferta', updated_at = ? WHERE id = ? AND status IN ('nou', 'contactat')", [at, Number(row.lead_id)]);
    }
    return { ok: true };
  });
}

// ── Contracte ──
export async function getSeries() {
  return (await getSetting('contract.series')) || DEFAULT_SERIES;
}

const pad = (n) => String(n).padStart(3, '0');
export const contractCode = (series, year, number) => `${series}-${year}/${pad(number)}`;

// Numărul următor pentru seria și anul curent (fără să-l consume).
export async function nextContractNumber(series, year) {
  const db = await getDb();
  const [c, m] = await Promise.all([
    db.get('SELECT value FROM counters WHERE key = ?', [`${series}:${year}`]),
    db.get('SELECT COALESCE(MAX(number), 0) AS m FROM contracts WHERE series = ? AND year = ?', [series, year]),
  ]);
  return Math.max(Number(c?.value || 0), Number(m.m)) + 1;
}

// Pentru a continua numerotarea de pe contractele de hârtie (ex. următorul să fie 89).
export async function setContractNumbering(series, year, next) {
  const db = await getDb();
  return db.tx(async (t) => {
    const m = await t.get('SELECT COALESCE(MAX(number), 0) AS m FROM contracts WHERE series = ? AND year = ?', [series, year]);
    if (next <= Number(m.m)) return { error: `Există deja contractul cu numărul ${Number(m.m)} pe ${year}. Următorul trebuie să fie mai mare.` };
    await t.run(
      `INSERT INTO counters (key, value) VALUES (?, ?)
       ON CONFLICT (key) DO UPDATE SET value = excluded.value`,
      [`${series}:${year}`, next - 1]
    );
    await setSettingTx(t, 'contract.series', series);
    return { ok: true };
  });
}

async function setSettingTx(t, key, value) {
  await t.run(
    `INSERT INTO settings (key, value, updated_at) VALUES (?, ?, ?)
     ON CONFLICT (key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`,
    [key, value, now()]
  );
}

// Oferta devine contract: număr nou (atomic), oferta → acceptată, cererea → confirmată.
// Avansul vine din ofertă. Cu signedName, clientul a acceptat singur pe pagina lui: contractul e direct semnat.
export async function confirmOffer(id, { notes = '', signedName = '' } = {}) {
  const series = await getSeries();
  const year = Number(todayInRomania().slice(0, 4));
  const db = await getDb();
  return db.tx(async (t) => {
    const row = await t.get('SELECT * FROM offers WHERE id = ?', [Number(id)]);
    if (!row) return { error: 'Oferta nu există.', status: 404 };
    if (row.status === 'acceptata') return { error: 'Oferta are deja contract.', status: 409 };
    const offer = await loadOffer(t, row);
    if (!offer.items.length) return { error: 'Oferta e goală.', status: 400 };
    const advance = Math.min(offer.advance, offer.total);
    const lead = await t.get('SELECT * FROM leads WHERE id = ?', [offer.leadId]);

    const key = `${series}:${year}`;
    const used = await t.get('SELECT COALESCE(MAX(number), 0) AS m FROM contracts WHERE series = ? AND year = ?', [series, year]);
    const counter = await t.get(
      `INSERT INTO counters (key, value) VALUES (?, 1)
       ON CONFLICT (key) DO UPDATE SET value = counters.value + 1
       RETURNING value`,
      [key]
    );
    let number = Number(counter.value);
    if (number <= Number(used.m)) {
      number = Number(used.m) + 1;
      await t.run('UPDATE counters SET value = ? WHERE key = ?', [number, key]);
    }
    const code = contractCode(series, year, number);
    const at = now();
    const c = await t.get(
      `INSERT INTO contracts (offer_id, lead_id, series, year, number, code, status, client_name, event_date, total, advance, dj_slug, dj_fee, notes, signed_name, signed_at, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) RETURNING id`,
      [
        offer.id, offer.leadId, series, year, number, code, signedName ? 'semnat' : 'in_asteptare', lead.client_name, lead.event_date,
        offer.total, advance, offer.dj || null, offer.djFee, notes, signedName, signedName ? at : null, at, at,
      ]
    );
    await t.run("UPDATE offers SET status = 'acceptata', updated_at = ? WHERE id = ?", [at, offer.id]);
    await t.run("UPDATE leads SET status = 'confirmat', dj_slug = COALESCE(?, dj_slug), updated_at = ? WHERE id = ?", [offer.dj || null, at, offer.leadId]);
    const eventId = await createEventFromContract(t, Number(c.id), { withPay: true });
    return { contract: { id: Number(c.id), code, eventId } };
  });
}

// Clientul semnează pe pagina lui un contract făcut deja de boss (a acceptat la telefon).
export async function signContract(id, name) {
  const db = await getDb();
  return db.tx(async (t) => {
    const r = await t.get('SELECT * FROM contracts WHERE id = ?', [Number(id)]);
    if (!r) return { error: 'Contractul nu există.', status: 404 };
    if (r.status === 'anulat') return { error: 'Contractul a fost anulat.', status: 409 };
    if (r.signed_at) return { error: 'Contractul e deja acceptat.', status: 409 };
    const at = now();
    await t.run("UPDATE contracts SET signed_name = ?, signed_at = ?, status = 'semnat', updated_at = ? WHERE id = ?", [name, at, at, Number(id)]);
    return { contract: toContract(await t.get('SELECT * FROM contracts WHERE id = ?', [Number(id)])) };
  });
}

function toContract(r) {
  return {
    id: Number(r.id),
    offerId: Number(r.offer_id),
    leadId: Number(r.lead_id),
    code: r.code,
    series: r.series,
    year: Number(r.year),
    number: Number(r.number),
    status: r.status,
    clientName: r.client_name,
    eventDate: r.event_date || '',
    total: Number(r.total),
    advance: Number(r.advance),
    advancePaid: Boolean(Number(r.advance_paid)),
    advancePaidAt: r.advance_paid_at || '',
    balancePaid: Boolean(Number(r.balance_paid)),
    balancePaidAt: r.balance_paid_at || '',
    signedName: r.signed_name || '',
    signedAt: r.signed_at || '',
    dj: r.dj_slug || '',
    djFee: Number(r.dj_fee),
    notes: r.notes,
    createdAt: r.created_at,
  };
}

export async function getContracts({ year } = {}) {
  const db = await getDb();
  const rows = year
    ? await db.all('SELECT * FROM contracts WHERE year = ? ORDER BY number DESC', [Number(year)])
    : await db.all('SELECT * FROM contracts ORDER BY year DESC, number DESC');
  return rows.map(toContract);
}

export async function contractYears() {
  const db = await getDb();
  return (await db.all('SELECT DISTINCT year FROM contracts ORDER BY year DESC')).map((r) => Number(r.year));
}

export async function getContract(id) {
  const db = await getDb();
  const r = await db.get('SELECT * FROM contracts WHERE id = ?', [Number(id)]);
  if (!r) return null;
  const contract = toContract(r);
  contract.lead = toLead(await db.get('SELECT * FROM leads WHERE id = ?', [contract.leadId]));
  contract.offer = await loadOffer(db, await db.get('SELECT * FROM offers WHERE id = ?', [contract.offerId]));
  const ev = await db.get('SELECT id FROM events WHERE contract_id = ?', [contract.id]);
  contract.eventId = ev ? Number(ev.id) : null;
  return contract;
}

export async function updateContract(id, f) {
  const db = await getDb();
  return db.tx(async (t) => {
    const r = await t.get('SELECT * FROM contracts WHERE id = ?', [Number(id)]);
    if (!r) return { error: 'Contractul nu există.', status: 404 };
    const sets = [];
    const params = [];
    if (f.status !== undefined) {
      sets.push('status = ?');
      params.push(f.status);
    }
    if (f.advance !== undefined) {
      if (f.advance > Number(r.total)) return { error: 'Avansul e mai mare decât totalul.', status: 400 };
      sets.push('advance = ?');
      params.push(f.advance);
    }
    if (f.advancePaid !== undefined) {
      sets.push('advance_paid = ?', 'advance_paid_at = ?');
      params.push(f.advancePaid ? 1 : 0, f.advancePaid ? r.advance_paid_at || now() : null);
    }
    if (f.balancePaid !== undefined) {
      sets.push('balance_paid = ?', 'balance_paid_at = ?');
      params.push(f.balancePaid ? 1 : 0, f.balancePaid ? r.balance_paid_at || now() : null);
    }
    if (f.notes !== undefined) {
      sets.push('notes = ?');
      params.push(f.notes);
    }
    if (!sets.length) return { error: 'Nimic de schimbat.', status: 400 };
    sets.push('updated_at = ?');
    params.push(now(), Number(id));
    await t.run(`UPDATE contracts SET ${sets.join(', ')} WHERE id = ?`, params);
    // Contract anulat → cererea devine „pierdut”; reactivat → înapoi la „confirmat”.
    if (f.status === 'anulat') await t.run("UPDATE leads SET status = 'pierdut', updated_at = ? WHERE id = ?", [now(), r.lead_id]);
    else if (f.status && r.status === 'anulat') await t.run("UPDATE leads SET status = 'confirmat', updated_at = ? WHERE id = ?", [now(), r.lead_id]);
    if (f.status) await syncEventWithContract(t, Number(id), f.status);
    return { contract: toContract(await t.get('SELECT * FROM contracts WHERE id = ?', [Number(id)])) };
  });
}

// Cifrele de bani pentru panou (contractele anulate nu se pun la socoteală).
export async function contractStats(today) {
  const db = await getDb();
  const year = Number(today.slice(0, 4));
  const [y, pending, upcoming] = await Promise.all([
    db.get("SELECT COUNT(*) AS n, COALESCE(SUM(total), 0) AS total, COALESCE(SUM(dj_fee), 0) AS fees FROM contracts WHERE status <> 'anulat' AND year = ?", [year]),
    db.get("SELECT COUNT(*) AS n, COALESCE(SUM(advance), 0) AS sum FROM contracts WHERE status <> 'anulat' AND advance_paid = 0 AND advance > 0"),
    db.all("SELECT * FROM contracts WHERE status <> 'anulat' AND event_date >= ? ORDER BY event_date LIMIT 10", [today]),
  ]);
  return {
    year,
    count: Number(y.n),
    total: Number(y.total),
    djFees: Number(y.fees),
    pendingAdvances: Number(pending.n),
    pendingAdvanceSum: Number(pending.sum),
    upcoming: upcoming.map(toContract),
  };
}

export { setSetting };
