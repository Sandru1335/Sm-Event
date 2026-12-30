// Banii firmei. Le vede doar boss-ul.
//
// Profitul unui eveniment = venit − onorarii − cheltuielile lui − amortizarea echipamentului dus acolo.
//   • venit: totalul contractului (dacă nu e anulat). La evenimentele fără contract, boss-ul îl scrie de mână.
//   • amortizarea: fiecare bucată costă prețul ei împărțit la (ani × evenimente pe an).
//     Se scade definitiv când evenimentul trece la „terminat” (singur, a doua zi după un eveniment confirmat, sau cu mâna) și nu trece de prețul de achiziție.
//     Până atunci apare ca estimare.
// Pe an se mai scad cheltuielile generale (fără eveniment). Venitul anului e suma contractelor semnate în el (vezi `accounting`).

import { getDb, now } from './db.js';
import { todayInRomania } from './dates.js';
import { addMonths } from './calendar.js';

export const EXPENSE_CATEGORIES = [
  ['combustibil', 'Combustibil'],
  ['transport', 'Transport'],
  ['personal', 'Personal și ajutoare'],
  ['echipament', 'Echipament nou'],
  ['consumabile', 'Consumabile (fum, confetti, baterii)'],
  ['marketing', 'Marketing'],
  ['chirie', 'Chirie și utilități'],
  ['taxe', 'Taxe și contabilitate'],
  ['altele', 'Altele'],
];
export const EXPENSE_LABEL = Object.fromEntries(EXPENSE_CATEGORIES);
// Costuri care nu se trec ca cheltuieli: vin din onorarii și din prețul echipamentului.
const COST_LABEL = { onorarii: 'Onorarii', amortizare: 'Amortizarea echipamentului' };

export const DEFAULT_DEPRECIATION = { years: 5, eventsPerYear: 50 };

async function readDepreciation(q) {
  const r = await q.get("SELECT value FROM settings WHERE key = 'depreciation'");
  try {
    const v = r ? JSON.parse(r.value) : {};
    return { ...DEFAULT_DEPRECIATION, ...v };
  } catch {
    return { ...DEFAULT_DEPRECIATION };
  }
}

export async function getDepreciationSettings() {
  return readDepreciation(await getDb());
}

export async function setDepreciationSettings({ years, eventsPerYear }) {
  const db = await getDb();
  await db.run(
    `INSERT INTO settings (key, value, updated_at) VALUES ('depreciation', ?, ?)
     ON CONFLICT (key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`,
    [JSON.stringify({ years, eventsPerYear }), now()]
  );
}

// Cât costă o bucată pe eveniment, în eurocenți.
const perUse = (item, s) => (item.qty > 0 && item.price > 0 ? Math.round(item.price / item.qty / (s.years * s.eventsPerYear)) : 0);

// Echipamentul dus la eveniment, cu prețul și cât s-a amortizat deja din el (la alte evenimente).
async function gearWithPrices(q, eventId) {
  return (
    await q.all(
      `SELECT g.equipment_id AS id, g.qty AS used, e.name, e.qty, e.purchase_price AS price,
              COALESCE((SELECT SUM(d.amount) FROM event_depreciation d WHERE d.equipment_id = e.id AND d.event_id <> ?), 0) AS done
       FROM event_gear g JOIN equipment e ON e.id = g.equipment_id WHERE g.event_id = ?`,
      [Number(eventId), Number(eventId)]
    )
  ).map((r) => ({ id: Number(r.id), name: r.name, used: Number(r.used), qty: Number(r.qty), price: Number(r.price), done: Number(r.done) }));
}

async function depreciationLines(q, eventId) {
  const s = await readDepreciation(q);
  return (await gearWithPrices(q, eventId))
    .map((g) => ({ equipmentId: g.id, name: g.name, amount: Math.max(0, Math.min(perUse(g, s) * g.used, g.price - g.done)) }))
    .filter((l) => l.amount > 0);
}

// Apelate din tranzacția care schimbă starea evenimentului.
export async function chargeDepreciation(t, eventId) {
  await t.run('DELETE FROM event_depreciation WHERE event_id = ?', [Number(eventId)]);
  for (const l of await depreciationLines(t, eventId)) {
    await t.run('INSERT INTO event_depreciation (event_id, equipment_id, amount) VALUES (?, ?, ?)', [Number(eventId), l.equipmentId, l.amount]);
  }
}

export async function clearDepreciation(t, eventId) {
  await t.run('DELETE FROM event_depreciation WHERE event_id = ?', [Number(eventId)]);
}

// ── Onorarii ──
const toPay = (r) => ({
  id: Number(r.id),
  member: r.member_slug || '',
  amount: Number(r.amount),
  paid: Boolean(Number(r.paid)),
  paidAt: r.paid_at || '',
  note: r.note,
});

export async function getPay(eventId, q) {
  const db = q || (await getDb());
  return (await db.all('SELECT * FROM event_pay WHERE event_id = ? ORDER BY sort, id', [Number(eventId)])).map(toPay);
}

// Onorariul DJ-ului, pus pe eveniment când oferta devine contract.
export async function addContractPay(t, eventId, slug, amount) {
  if (!slug || !(amount > 0)) return;
  await t.run('INSERT INTO event_pay (event_id, member_slug, amount, paid, note, sort) VALUES (?, ?, ?, 0, ?, 10)', [Number(eventId), slug, amount, 'din contract']);
}

// Primește lista întreagă: [{ id?, member, amount, paid, note }].
export async function setPay(eventId, list) {
  const db = await getDb();
  return db.tx(async (t) => {
    if (!(await t.get('SELECT id FROM events WHERE id = ?', [Number(eventId)]))) return { error: 'Evenimentul nu există.', status: 404 };
    const before = Object.fromEntries((await getPay(eventId, t)).map((p) => [p.id, p]));
    await t.run('DELETE FROM event_pay WHERE event_id = ?', [Number(eventId)]);
    let sort = 0;
    for (const p of list) {
      const old = p.id ? before[p.id] : null;
      const paidAt = p.paid ? old?.paid ? old.paidAt : now() : null;
      await t.run('INSERT INTO event_pay (event_id, member_slug, amount, paid, paid_at, note, sort) VALUES (?, ?, ?, ?, ?, ?, ?)', [
        Number(eventId),
        p.member || null,
        p.amount,
        p.paid ? 1 : 0,
        paidAt,
        p.note || '',
        (sort += 10),
      ]);
    }
    return { pay: await getPay(eventId, t) };
  });
}

// Onorariile neplătite pentru evenimente care au avut loc.
export async function unpaidFees(today) {
  const db = await getDb();
  const rows = await db.all(
    `SELECT p.*, ev.title, ev.event_date FROM event_pay p JOIN events ev ON ev.id = p.event_id
     WHERE p.paid = 0 AND p.amount > 0 AND ev.state <> 'anulat' AND ev.event_date <= ? ORDER BY ev.event_date, p.id`,
    [today]
  );
  return rows.map((r) => ({ ...toPay(r), eventId: Number(r.event_id), eventTitle: r.title, eventDate: r.event_date }));
}

// ── Cheltuieli ──
const toExpense = (r) => ({
  id: Number(r.id),
  date: r.spent_on,
  category: r.category,
  amount: Number(r.amount),
  description: r.description,
  eventId: r.event_id == null ? null : Number(r.event_id),
  eventTitle: r.event_title || '',
  createdBy: r.created_by,
});

export async function addExpense(f) {
  const db = await getDb();
  if (f.eventId && !(await db.get('SELECT id FROM events WHERE id = ?', [f.eventId]))) return { error: 'Evenimentul nu există.', status: 400 };
  const row = await db.get(
    'INSERT INTO expenses (spent_on, category, amount, description, event_id, created_by, created_at) VALUES (?, ?, ?, ?, ?, ?, ?) RETURNING id',
    [f.date, f.category, f.amount, f.description || '', f.eventId || null, f.createdBy || '', now()]
  );
  return { id: Number(row.id) };
}

export async function deleteExpense(id) {
  const db = await getDb();
  const r = await db.get('DELETE FROM expenses WHERE id = ? RETURNING id', [Number(id)]);
  return Boolean(r);
}

export async function getExpenses({ year, eventId } = {}) {
  const db = await getDb();
  const where = [];
  const params = [];
  if (year) {
    where.push('x.spent_on >= ? AND x.spent_on < ?');
    params.push(`${year}-01-01`, `${year + 1}-01-01`);
  }
  if (eventId) {
    where.push('x.event_id = ?');
    params.push(Number(eventId));
  }
  const rows = await db.all(
    `SELECT x.*, ev.title AS event_title FROM expenses x LEFT JOIN events ev ON ev.id = x.event_id
     ${where.length ? `WHERE ${where.join(' AND ')}` : ''} ORDER BY x.spent_on DESC, x.id DESC`,
    params
  );
  return rows.map(toExpense);
}

// ── Pe eveniment ──
export async function setEventRevenue(eventId, cents) {
  const db = await getDb();
  const r = await db.get('UPDATE events SET revenue = ?, updated_at = ? WHERE id = ? AND contract_id IS NULL RETURNING id', [cents, now(), Number(eventId)]);
  return Boolean(r);
}

async function revenueOf(q, ev) {
  if (ev.contract_id) {
    const c = await q.get('SELECT total, status FROM contracts WHERE id = ?', [ev.contract_id]);
    return c && c.status !== 'anulat' ? Number(c.total) : 0;
  }
  return Number(ev.revenue || 0);
}

export async function eventMoney(eventId) {
  const db = await getDb();
  const ev = await db.get('SELECT * FROM events WHERE id = ?', [Number(eventId)]);
  if (!ev) return null;
  const [revenue, pay, expenses, charged] = await Promise.all([
    revenueOf(db, ev),
    getPay(ev.id, db),
    getExpenses({ eventId: ev.id }),
    db.all('SELECT d.equipment_id, d.amount, e.name FROM event_depreciation d JOIN equipment e ON e.id = d.equipment_id WHERE d.event_id = ?', [ev.id]),
  ]);
  const final = ev.state === 'terminat';
  const dep = final
    ? charged.map((r) => ({ equipmentId: Number(r.equipment_id), name: r.name, amount: Number(r.amount) }))
    : await depreciationLines(db, ev.id);
  const sum = (list) => list.reduce((s, x) => s + x.amount, 0);
  const cancelled = ev.state === 'anulat';
  const totals = {
    revenue,
    pay: sum(pay),
    expenses: sum(expenses),
    depreciation: cancelled ? 0 : sum(dep),
  };
  totals.profit = totals.revenue - totals.pay - totals.expenses - totals.depreciation;
  return { hasContract: Boolean(ev.contract_id), revenueManual: Number(ev.revenue || 0), status: ev.state, final, pay, expenses, depreciation: dep, totals };
}

// ── Contabilitatea ──
// Toate intrările și ieșirile, fiecare cu ziua ei. Din ele ies cardurile pe an, graficele și venitul pe DJ, deci se potrivesc.
//   • venit: contractele semnate, în ziua semnării. La evenimentele fără contract, suma scrisă de mână, în ziua evenimentului.
//   • ce ține de un eveniment (cheltuieli, onorarii, amortizare) intră în ziua lui; cheltuielile generale, în ziua lor.
async function ledger(db) {
  const [contracts, manual, spent, fees, dep, djs] = await Promise.all([
    db.all("SELECT c.total, c.signed_at, c.created_at, c.dj_slug, ev.crew FROM contracts c LEFT JOIN events ev ON ev.contract_id = c.id WHERE c.status = 'semnat'"),
    db.all("SELECT revenue, event_date, crew FROM events WHERE contract_id IS NULL AND revenue > 0 AND event_date IS NOT NULL AND state <> 'anulat'"),
    db.all('SELECT x.amount, x.category, COALESCE(ev.event_date, x.spent_on) AS day FROM expenses x LEFT JOIN events ev ON ev.id = x.event_id'),
    db.all("SELECT p.amount, ev.event_date AS day FROM event_pay p JOIN events ev ON ev.id = p.event_id WHERE ev.event_date IS NOT NULL AND ev.state <> 'anulat'"),
    db.all('SELECT d.amount, ev.event_date AS day FROM event_depreciation d JOIN events ev ON ev.id = d.event_id WHERE ev.event_date IS NOT NULL'),
    db.all("SELECT slug FROM members WHERE role = 'dj'"),
  ]);
  const isDj = new Set(djs.map((r) => r.slug));
  // DJ-ul e cel trecut la eveniment; din contract doar dacă la eveniment nu e nimeni.
  const djOf = (crew, fallback) => {
    let list = [];
    try {
      list = JSON.parse(crew || '[]').filter((s) => isDj.has(s));
    } catch {
      // Echipa nu se poate citi: rămâne cel din contract.
    }
    return list.length ? list : fallback ? [fallback] : [];
  };
  return {
    income: [
      ...contracts.map((r) => ({ day: todayInRomania(new Date(r.signed_at || r.created_at)), amount: Number(r.total), djs: djOf(r.crew, r.dj_slug) })),
      ...manual.map((r) => ({ day: r.event_date, amount: Number(r.revenue), djs: djOf(r.crew), manual: true })),
    ],
    costs: [
      ...spent.map((r) => ({ day: r.day, amount: Number(r.amount), category: r.category })),
      ...fees.map((r) => ({ day: r.day, amount: Number(r.amount), category: 'onorarii' })),
      ...dep.map((r) => ({ day: r.day, amount: Number(r.amount), category: 'amortizare' })),
    ].filter((x) => x.amount > 0),
  };
}

const sumOf = (list) => list.reduce((s, x) => s + x.amount, 0);

// Pagina Contabilitate: cardurile anului ales, cheltuielile pe categorii, istoricul pe luni și venitul fiecărui DJ de la 1 ianuarie până azi.
export async function accounting(year, today) {
  const db = await getDb();
  const [{ income, costs }, members, unsigned] = await Promise.all([
    ledger(db),
    db.all("SELECT slug, name, removed_at FROM members WHERE role = 'dj' ORDER BY sort, name"),
    db.all("SELECT total, created_at FROM contracts WHERE status = 'in_asteptare'"),
  ]);
  const inYear = (x) => x.day.startsWith(`${year}-`);
  const yearIncome = income.filter(inYear);
  const yearCosts = costs.filter(inYear);
  const revenue = sumOf(yearIncome);
  const spent = sumOf(yearCosts);

  const byCategory = {};
  for (const x of yearCosts) byCategory[x.category] = (byCategory[x.category] || 0) + x.amount;

  // Istoricul: de la prima sumă până la luna de acum, fără luni sărite. Ce e în viitor nu e istoric.
  const month = today.slice(0, 7);
  const all = [...income, ...costs].map((x) => x.day.slice(0, 7)).filter((m) => m <= month);
  const history = [];
  if (all.length) {
    const at = {};
    for (const x of income) (at[x.day.slice(0, 7)] ||= [0, 0])[0] += x.amount;
    for (const x of costs) (at[x.day.slice(0, 7)] ||= [0, 0])[1] += x.amount;
    for (let m = all.sort()[0]; m <= month; m = addMonths(`${m}-01`, 1).slice(0, 7)) history.push({ month: m, income: at[m]?.[0] || 0, costs: at[m]?.[1] || 0 });
  }

  // Venitul pe DJ: dacă la un eveniment merg doi, se împarte la ei.
  const from = `${today.slice(0, 4)}-01-01`;
  const perDj = Object.fromEntries(members.filter((m) => !m.removed_at).map((m) => [m.slug, 0]));
  let noDj = 0;
  for (const x of income) {
    if (x.day < from || x.day > today) continue;
    if (!x.djs.length) noDj += x.amount;
    for (const s of x.djs) perDj[s] = (perDj[s] || 0) + x.amount / x.djs.length;
  }
  const names = Object.fromEntries(members.map((m) => [m.slug, m.name]));

  return {
    revenue,
    costs: spent,
    profit: revenue - spent,
    contracts: yearIncome.filter((x) => !x.manual).length,
    manual: sumOf(yearIncome.filter((x) => x.manual)),
    unsigned: sumOf(unsigned.filter((r) => todayInRomania(new Date(r.created_at)).startsWith(`${year}-`)).map((r) => ({ amount: Number(r.total) }))),
    categories: Object.entries(byCategory)
      .map(([key, amount]) => ({ key, label: EXPENSE_LABEL[key] || COST_LABEL[key] || key, amount, share: amount / spent }))
      .sort((p, q) => q.amount - p.amount),
    history,
    djs: [
      ...Object.entries(perDj).map(([slug, amount]) => ({ key: slug, label: names[slug] || slug, amount: Math.round(amount) })),
      ...(noDj ? [{ key: '', label: 'Fără DJ trecut', amount: noDj }] : []),
    ].sort((p, q) => q.amount - p.amount),
  };
}

// Tabelul „Pe evenimente”: ce a adus și ce a costat fiecare eveniment din an.
export async function yearEvents(year) {
  const db = await getDb();
  const evs = await db.all(
    `SELECT ev.*, c.total AS c_total, c.status AS c_status FROM events ev LEFT JOIN contracts c ON c.id = ev.contract_id
     WHERE ev.event_date >= ? AND ev.event_date < ? AND ev.state <> 'anulat' ORDER BY ev.event_date, ev.id`,
    [`${year}-01-01`, `${year + 1}-01-01`]
  );
  const by = async (sql) => Object.fromEntries((await db.all(sql)).map((r) => [Number(r.event_id), Number(r.a)]));
  const [payBy, expBy, depBy] = await Promise.all([
    by('SELECT event_id, SUM(amount) AS a FROM event_pay GROUP BY event_id'),
    by('SELECT event_id, SUM(amount) AS a FROM expenses WHERE event_id IS NOT NULL GROUP BY event_id'),
    by('SELECT event_id, SUM(amount) AS a FROM event_depreciation GROUP BY event_id'),
  ]);
  const list = [];
  for (const ev of evs) {
    const id = Number(ev.id);
    const final = ev.state === 'terminat';
    const depreciation = final ? depBy[id] || 0 : (await depreciationLines(db, id)).reduce((a, l) => a + l.amount, 0);
    const revenue = ev.contract_id ? (ev.c_status !== 'anulat' ? Number(ev.c_total) : 0) : Number(ev.revenue || 0);
    const pay = payBy[id] || 0;
    const expenses = expBy[id] || 0;
    // Un eveniment neconfirmat apare doar dacă are deja bani trecuți pe el.
    if (['draft', 'neconfirmat'].includes(ev.state) && !revenue && !pay && !expenses) continue;
    list.push({ id, title: ev.title, date: ev.event_date, status: ev.state, final, revenue, pay, expenses, depreciation, profit: revenue - pay - expenses - depreciation });
  }
  return list;
}

// Cât s-a amortizat din fiecare echipament (pentru Setări).
export async function depreciationByEquipment() {
  const db = await getDb();
  return Object.fromEntries((await db.all('SELECT equipment_id, SUM(amount) AS a FROM event_depreciation GROUP BY equipment_id')).map((r) => [Number(r.equipment_id), Number(r.a)]));
}
