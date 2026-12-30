// Pachete (catalogul de prețuri), oferte și contracte. La fel pentru boss și echipă, în afară de onorarii (hideFee).

import crypto from 'node:crypto';
import { getDb, now } from './db.js';
import { toLead, getSetting, getMembers } from './store.js';
import { getTemplates } from './templateStore.js';
import { contractValues, emptyFields, fillClauses, readClauses, CONTRACT_FIELDS } from './templates.js';
import { offerTotals, advanceFor } from './money.js';
import { todayInRomania } from './dates.js';
import { createEventFromContract, syncEventWithContract, techFrom, getEvent } from './events.js';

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

// Tot catalogul, dintr-o singură salvare. `removed`: cele scoase din ofertă (rămân în ofertele vechi și se pot pune înapoi).
export async function savePackages(list, removed = []) {
  const db = await getDb();
  await db.tx(async (t) => {
    const at = now();
    let sort = 0;
    for (const p of list) {
      sort += 10;
      const kept = p.id && (await t.get('UPDATE packages SET name = ?, description = ?, price = ?, active = 1, sort = ?, updated_at = ? WHERE id = ? RETURNING id', [p.name, p.description, p.price, sort, at, p.id]));
      if (!kept) {
        await t.run('INSERT INTO packages (category, name, description, price, active, sort, updated_at) VALUES (?, ?, ?, ?, 1, ?, ?)', [p.category, p.name, p.description, p.price, sort, at]);
      }
    }
    for (const id of removed) await t.run('UPDATE packages SET active = 0, updated_at = ? WHERE id = ?', [at, id]);
  });
  return getPackages();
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
    advance: advanceFor(totals.total),
    clientNote: r.client_note,
    validUntil: r.valid_until || '',
    createdAt: r.created_at,
    updatedAt: r.updated_at,
    sentAt: r.sent_at || '',
    agreedAt: r.agreed_at || '',
    conditions: r.conditions || '',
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

// Condițiile vin din template și se copiază pe ofertă: dacă le schimbi după, ofertele începute rămân cu ale lor.
export async function createOffer(leadId) {
  const db = await getDb();
  const { offer } = await getTemplates();
  return db.tx(async (t) => {
    const lead = await t.get('SELECT * FROM leads WHERE id = ?', [Number(leadId)]);
    if (!lead) return null;
    const at = now();
    const token = crypto.randomBytes(18).toString('base64url');
    const row = await t.get(
      'INSERT INTO offers (lead_id, token, status, dj_slug, conditions, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?) RETURNING id',
      [Number(leadId), token, 'ciorna', lead.dj_slug || null, offer.conditions, at, at]
    );
    return Number(row.id);
  });
}

// Oferta unui contract se mai schimbă cât timp nu e nimic semnat sau plătit.
export const contractOpen = (c) => c.status === 'in_asteptare' && !c.advancePaid && !c.balancePaid;

// Înlocuiește toate liniile ofertei și câmpurile ei. Dacă are deja contract, se schimbă și totalul lui, și ce încărcăm.
export async function saveOffer(id, o) {
  const db = await getDb();
  return db.tx(async (t) => {
    const row = await t.get('SELECT * FROM offers WHERE id = ?', [Number(id)]);
    if (!row) return { error: 'Oferta nu există.', status: 404 };
    const c = row.status === 'acceptata' ? await t.get('SELECT * FROM contracts WHERE offer_id = ?', [Number(id)]) : null;
    if (c && !contractOpen(toContract(c))) return { error: 'Contractul e semnat sau plătit. Ca să schimbi oferta, debifează întâi „Semnat” și „Avans încasat”.', status: 409 };
    const total = Math.max(0, o.items.reduce((s, it) => s + it.qty * it.unitPrice, 0) - o.discount);
    if (c && !total) return { error: 'Contractul are nevoie de un total.', status: 400 };
    const at = now();
    // Clientul a spus da la alt preț: după schimbare trebuie întrebat din nou.
    if (row.agreed_at && total !== (await loadOffer(t, row)).total) await t.run('UPDATE offers SET agreed_at = NULL WHERE id = ?', [Number(id)]);
    await t.run('UPDATE offers SET dj_slug = ?, dj_fee = ?, discount = ?, advance = ?, client_note = ?, valid_until = ?, updated_at = ? WHERE id = ?', [
      c ? row.dj_slug : o.dj || null, // după contract, echipa și onorariul se schimbă din eveniment
      c || o.djFee === undefined ? Number(row.dj_fee) : o.djFee, // echipa nu-l vede, deci nu-l schimbă
      o.discount,
      advanceFor(total),
      o.clientNote,
      c ? row.valid_until : o.validUntil || null,
      at,
      Number(id),
    ]);
    if (c) {
      const own = Number(c.advance) !== advanceFor(Number(c.total)); // un avans stabilit altfel rămâne cum l-ați stabilit
      await t.run('UPDATE contracts SET total = ?, advance = ?, updated_at = ? WHERE id = ?', [total, own ? Math.min(Number(c.advance), total) : advanceFor(total), at, Number(c.id)]);
      await t.run('UPDATE events SET tech = ?, updated_at = ? WHERE contract_id = ?', [JSON.stringify(techFrom(o.items)), at, Number(c.id)]);
    }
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

// Clientul a acceptat oferta (ne-a spus la telefon sau pe WhatsApp). Din clipa asta boss-ul poate genera contractul.
export async function setOfferAgreed(id, agreed) {
  const db = await getDb();
  const at = now();
  const r = await db.get("UPDATE offers SET agreed_at = ?, updated_at = ? WHERE id = ? AND status IN ('ciorna', 'trimisa') RETURNING lead_id", [agreed ? at : null, at, Number(id)]);
  if (!r) return { error: 'Oferta are deja contract.', status: 409 };
  return { ok: true };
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

// Oferta care devine contract când confirmi evenimentul: ultima salvată, cu preț, dacă încă nu e contract.
export async function openOfferFor(eventId) {
  const db = await getDb();
  const ev = await db.get('SELECT lead_id, contract_id FROM events WHERE id = ?', [Number(eventId)]);
  if (!ev?.lead_id || ev.contract_id || (await db.get('SELECT id FROM contracts WHERE lead_id = ?', [ev.lead_id]))) return null;
  const offer = await loadOffer(db, await db.get("SELECT * FROM offers WHERE lead_id = ? AND status IN ('ciorna', 'trimisa') ORDER BY id DESC LIMIT 1", [ev.lead_id]));
  return offer?.items.length && offer.total > 0 ? offer : null;
}

// Onorariul DJ-ului ține de bani: îl vede doar boss-ul.
export const hideFee = (x, session) => {
  if (!x || session.zone === 'boss') return x;
  const { djFee, ...rest } = x;
  return rest;
};

// Clauzele unui contract, cu câmpurile completate. Până la semnare urmează oferta și evenimentul (dacă se schimbă data, se
// schimbă și în contract); de la semnare rămân exact cum au fost.
export async function contractClauses(c) {
  if (c.signedTerms) return readClauses(c.signedTerms);
  const { getCompany, getPortalSettings } = await import('./portal.js');
  const [company, settings, members, event, templates] = await Promise.all([getCompany(), getPortalSettings(), getMembers({ withRemoved: true }), c.eventId ? getEvent(c.eventId) : null, c.terms == null ? getTemplates() : null]);
  const names = Object.fromEntries(members.map((m) => [m.slug, m.name]));
  return fillClauses(templates ? templates.contract.clauses : readClauses(c.terms), contractValues({ company, settings, event, lead: c.lead, offer: c.offer, contract: c, names }));
}

// Ce câmpuri folosite în contract ar rămâne goale dacă l-ai genera acum (ex. ora, IBAN-ul).
export async function contractGaps(event, lead, offer) {
  const { getCompany, getPortalSettings } = await import('./portal.js');
  const [company, settings, { contract }] = await Promise.all([getCompany(), getPortalSettings(), getTemplates()]);
  const values = contractValues({ company, settings, event, lead, offer });
  const text = contract.clauses.map((c) => `${c.title}\n${c.text}`).join('\n');
  return emptyFields(text, { ...values, numar_contract: '-' }).map((k) => CONTRACT_FIELDS.find(([f]) => f === k)?.[1] || k);
}

// Oferta devine contract: număr nou (atomic), oferta → acceptată, cererea → confirmată.
// Avansul e 30% din total. Se întâmplă când boss-ul pune evenimentul pe „Confirmat” sau apasă „Generează contractul din ofertă”.
export async function confirmOffer(id, { notes = '', signedName = '' } = {}) {
  const series = await getSeries();
  const year = Number(todayInRomania().slice(0, 4));
  const terms = JSON.stringify((await getTemplates()).contract.clauses);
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
      `INSERT INTO contracts (offer_id, lead_id, series, year, number, code, status, client_name, event_date, total, advance, dj_slug, dj_fee, notes, terms, signed_name, signed_at, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) RETURNING id`,
      [
        offer.id, offer.leadId, series, year, number, code, signedName ? 'semnat' : 'in_asteptare', lead.client_name, lead.event_date,
        offer.total, advance, offer.dj || null, offer.djFee, notes, terms, signedName, signedName ? at : null, at, at,
      ]
    );
    await t.run("UPDATE offers SET status = 'acceptata', updated_at = ? WHERE id = ?", [at, offer.id]);
    await t.run("UPDATE leads SET status = 'confirmat', dj_slug = COALESCE(?, dj_slug), updated_at = ? WHERE id = ?", [offer.dj || null, at, offer.leadId]);
    const eventId = await createEventFromContract(t, Number(c.id), { withPay: true });
    return { contract: { id: Number(c.id), code, eventId } };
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
    terms: r.terms, // clauzele din template, cu câmpurile lor; null la contractele dinainte să se copieze
    signedTerms: r.signed_terms || '',
    invoicedAt: r.invoiced_at || '',
    invoiceNo: r.invoice_no || '',
    createdAt: r.created_at,
  };
}

// Registrul, cu titlul evenimentului.
export async function getContracts({ year } = {}) {
  const db = await getDb();
  const rows = year
    ? await db.all('SELECT c.*, (SELECT MAX(e.id) FROM events e WHERE e.contract_id = c.id) AS event_id, (SELECT MAX(e.title) FROM events e WHERE e.contract_id = c.id) AS event_title FROM contracts c WHERE c.year = ? ORDER BY c.number DESC', [Number(year)])
    : await db.all('SELECT c.*, (SELECT MAX(e.id) FROM events e WHERE e.contract_id = c.id) AS event_id, (SELECT MAX(e.title) FROM events e WHERE e.contract_id = c.id) AS event_title FROM contracts c ORDER BY c.year DESC, c.number DESC');
  return rows.map((r) => ({ ...toContract(r), eventId: r.event_id == null ? null : Number(r.event_id), eventTitle: r.event_title || '' }));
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
  const current = f.status === 'semnat' ? await getContract(id) : null;
  const signedTerms = current && JSON.stringify(await contractClauses(current));
  return db.tx(async (t) => {
    const r = await t.get('SELECT * FROM contracts WHERE id = ?', [Number(id)]);
    if (!r) return { error: 'Contractul nu există.', status: 404 };
    const sets = [];
    const params = [];
    if (f.status !== undefined) {
      sets.push('status = ?');
      params.push(f.status);
      // Data semnării ține venitul pe anul lui. Un contract anulat și-o păstrează, ca reluat să fie tot semnat.
      if (f.status !== 'anulat') {
        sets.push('signed_at = ?', 'signed_terms = ?');
        params.push(...(f.status === 'semnat' ? [r.signed_at || now(), r.signed_terms || signedTerms] : [null, null]));
      }
    }
    if (f.invoiced !== undefined) {
      sets.push('invoiced_at = ?', 'invoice_no = ?');
      params.push(f.invoiced ? r.invoiced_at || now() : null, f.invoiced ? f.invoiceNo || '' : '');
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
