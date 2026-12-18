// Evenimentele: ce vede echipa (fără bani), chestionarul clientului, lista tehnică și notițele.
// Un eveniment apare singur când o ofertă devine contract. Boss-ul poate adăuga și evenimente fără contract.

import crypto from 'node:crypto';
import { getDb, now } from './db.js';
import { cleanAnswers } from './questionnaire.js';
import { cleanPlan, planLocked, DEFAULT_LOCK_DAYS } from './plan.js';
import { chargeDepreciation, clearDepreciation, addContractPay } from './finance.js';

export const EVENT_STATUSES = ['programat', 'terminat', 'anulat'];
export const EVENT_STATUS_LABEL = { programat: 'Programat', terminat: 'Terminat', anulat: 'Anulat' };

const parse = (s, fallback) => {
  try {
    return s ? JSON.parse(s) : fallback;
  } catch {
    return fallback;
  }
};

const newToken = () => crypto.randomBytes(18).toString('base64url');
const newItemId = () => crypto.randomBytes(6).toString('base64url');

export function toEvent(r) {
  return {
    id: Number(r.id),
    contractId: r.contract_id == null ? null : Number(r.contract_id),
    leadId: r.lead_id == null ? null : Number(r.lead_id),
    title: r.title,
    type: r.event_type,
    date: r.event_date || '',
    arriveTime: r.arrive_time,
    startTime: r.start_time,
    endTime: r.end_time,
    location: r.location,
    address: r.address,
    guests: r.guests == null ? null : Number(r.guests),
    clientName: r.client_name,
    clientPhone: r.client_phone,
    clientEmail: r.client_email,
    crew: parse(r.crew, []),
    status: r.status,
    brief: r.brief,
    tech: parse(r.tech, []),
    qToken: r.q_token,
    answers: parse(r.q_answers, {}),
    plan: parse(r.plan, {}),
    djNotes: r.dj_notes || '',
    prep: parse(r.prep, {}),
    qSavedAt: r.q_saved_at || '',
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

// Titlul de la început: „Nuntă · Maria Ionescu”.
const makeTitle = (type, name) => [type, name].filter(Boolean).join(' · ') || 'Eveniment';

async function insertEvent(t, e) {
  const at = now();
  const row = await t.get(
    `INSERT INTO events (contract_id, lead_id, title, event_type, event_date, arrive_time, start_time, end_time, location, address, guests,
                         client_name, client_phone, client_email, crew, crew_roles, status, brief, tech, q_token, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) RETURNING id`,
    [
      e.contractId ?? null,
      e.leadId ?? null,
      e.title,
      e.type || '',
      e.date || null,
      e.arriveTime || '',
      e.startTime || '',
      e.endTime || '',
      e.location || '',
      e.address || '',
      e.guests ?? null,
      e.clientName || '',
      e.clientPhone || '',
      e.clientEmail || '',
      JSON.stringify(e.crew || []),
      '{}',
      e.status || 'programat',
      e.brief || '',
      JSON.stringify(e.tech || []),
      newToken(),
      at,
      at,
    ]
  );
  return Number(row.id);
}

// Folosit în tranzacția care confirmă oferta (și la migrare, pentru contractele vechi).
// Lista tehnică pornește din liniile ofertei, fără transport și alte costuri.
export async function createEventFromContract(t, contractId, { withPay = false } = {}) {
  const c = await t.get('SELECT * FROM contracts WHERE id = ?', [contractId]);
  if (!c) return null;
  const existing = await t.get('SELECT id FROM events WHERE contract_id = ?', [contractId]);
  if (existing) return Number(existing.id);
  const lead = await t.get('SELECT * FROM leads WHERE id = ?', [c.lead_id]);
  const items = await t.all("SELECT name, qty FROM offer_items WHERE offer_id = ? AND category <> 'altele' ORDER BY sort, id", [c.offer_id]);
  const id = await insertEvent(t, {
    contractId,
    leadId: c.lead_id,
    title: makeTitle(lead?.event_type, c.client_name),
    type: lead?.event_type || '',
    date: c.event_date,
    location: lead?.location || '',
    guests: lead?.guests ?? null,
    clientName: c.client_name,
    clientPhone: lead?.phone || '',
    clientEmail: lead?.email || '',
    crew: c.dj_slug ? [c.dj_slug] : [],
    status: c.status === 'anulat' ? 'anulat' : 'programat',
    tech: items.map((i) => ({ id: newItemId(), text: Number(i.qty) > 1 ? `${i.name} × ${Number(i.qty)}` : i.name, done: false })),
  });
  if (withPay) await addContractPay(t, id, c.dj_slug, Number(c.dj_fee));
  return id;
}

// Eveniment adăugat de boss, fără ofertă (o colaborare, un festival).
// Primește și o fișă de client, ca orice eveniment să fie găsit în Clienți. Întoarce { id, leadId }.
export async function createEvent(e) {
  const db = await getDb();
  return db.tx(async (t) => {
    let leadId = e.leadId ?? null;
    if (!leadId) {
      const at = now();
      const lead = await t.get(
        `INSERT INTO leads (portal_token, created_at, updated_at, source, client_name, phone, email, event_date, event_type, location, guests, status)
         VALUES (?, ?, ?, 'manual', ?, ?, ?, ?, ?, ?, ?, 'confirmat') RETURNING id`,
        [crypto.randomBytes(18).toString('base64url'), at, at, e.clientName || e.title || 'Eveniment', e.clientPhone || '', e.clientEmail || '', e.date || null, e.type || '', e.location || '', e.guests ?? null]
      );
      leadId = Number(lead.id);
    }
    const id = await insertEvent(t, { ...e, leadId, title: e.title || makeTitle(e.type, e.clientName) });
    return { id, leadId };
  });
}

export async function getEvent(id) {
  const db = await getDb();
  const r = await db.get('SELECT * FROM events WHERE id = ?', [Number(id)]);
  return r ? toEvent(r) : null;
}

export async function getEventByToken(token) {
  if (!/^[A-Za-z0-9_-]{20,64}$/.test(String(token || ''))) return null;
  const db = await getDb();
  const r = await db.get('SELECT * FROM events WHERE q_token = ?', [token]);
  return r ? toEvent(r) : null;
}

// Evenimentele dintr-un interval de zile (inclusiv capetele). `member` = doar cele la care e în echipă.
export async function getEvents({ from, to, member, includeCancelled = true, limit = 500 } = {}) {
  const db = await getDb();
  const where = [];
  const params = [];
  if (from) {
    where.push('event_date >= ?');
    params.push(from);
  }
  if (to) {
    where.push('event_date <= ?');
    params.push(to);
  }
  if (!includeCancelled) where.push("status <> 'anulat'");
  const rows = await db.all(
    `SELECT * FROM events ${where.length ? `WHERE ${where.join(' AND ')}` : ''} ORDER BY event_date, start_time, id LIMIT ${Number(limit)}`,
    params
  );
  const list = rows.map(toEvent);
  return member ? list.filter((e) => e.crew.includes(member)) : list;
}

export async function getUndatedEvents() {
  const db = await getDb();
  return (await db.all("SELECT * FROM events WHERE event_date IS NULL AND status <> 'anulat' ORDER BY id")).map(toEvent);
}

export async function upcomingEvents(today, { member, limit = 8 } = {}) {
  const list = await getEvents({ from: today, member, includeCancelled: false });
  return list.slice(0, limit);
}


// Detaliile pe care le schimbă boss-ul. Data se păstrează și pe contract și pe cerere.
const EDITABLE = {
  title: 'title',
  type: 'event_type',
  date: 'event_date',
  arriveTime: 'arrive_time',
  startTime: 'start_time',
  endTime: 'end_time',
  location: 'location',
  address: 'address',
  guests: 'guests',
  clientName: 'client_name',
  clientPhone: 'client_phone',
  clientEmail: 'client_email',
  crew: 'crew',
  status: 'status',
  brief: 'brief',
};

export async function updateEvent(id, f) {
  const db = await getDb();
  return db.tx(async (t) => {
    const r = await t.get('SELECT * FROM events WHERE id = ?', [Number(id)]);
    if (!r) return { error: 'Evenimentul nu există.', status: 404 };
    const sets = [];
    const params = [];
    for (const [k, col] of Object.entries(EDITABLE)) {
      if (f[k] === undefined) continue;
      sets.push(`${col} = ?`);
      params.push(k === 'crew' ? JSON.stringify(f[k]) : k === 'date' ? f[k] || null : f[k]);
    }
    if (!sets.length) return { error: 'Nimic de schimbat.', status: 400 };
    const at = now();
    sets.push('updated_at = ?');
    params.push(at, Number(id));
    await t.run(`UPDATE events SET ${sets.join(', ')} WHERE id = ?`, params);
    if (f.status && f.status !== r.status) {
      if (f.status === 'terminat') await chargeDepreciation(t, Number(id));
      else if (r.status === 'terminat') await clearDepreciation(t, Number(id));
    }
    if (f.date !== undefined && r.contract_id) {
      await t.run('UPDATE contracts SET event_date = ?, updated_at = ? WHERE id = ?', [f.date || null, at, r.contract_id]);
    }
    if (f.date !== undefined && r.lead_id) {
      await t.run('UPDATE leads SET event_date = ?, updated_at = ? WHERE id = ?', [f.date || null, at, r.lead_id]);
    }
    return { event: toEvent(await t.get('SELECT * FROM events WHERE id = ?', [Number(id)])) };
  });
}

// Contract anulat: evenimentul se anulează. Contract reactivat: evenimentul revine la „programat”.
export async function syncEventWithContract(t, contractId, contractStatus) {
  if (contractStatus === 'anulat') {
    const ev = await t.get('SELECT id FROM events WHERE contract_id = ?', [contractId]);
    if (ev) await clearDepreciation(t, Number(ev.id));
    await t.run("UPDATE events SET status = 'anulat', updated_at = ? WHERE contract_id = ?", [now(), contractId]);
  } else {
    await t.run("UPDATE events SET status = 'programat', updated_at = ? WHERE contract_id = ? AND status = 'anulat'", [now(), contractId]);
  }
}

// Lista tehnică: o primește întreagă, cu ce e bifat.
export function cleanTech(list) {
  if (!Array.isArray(list)) return null;
  const out = [];
  for (const it of list.slice(0, 100)) {
    const text = String(it?.text ?? '').trim().slice(0, 160);
    if (!text) continue;
    const id = /^[A-Za-z0-9_-]{4,16}$/.test(String(it?.id || '')) ? it.id : newItemId();
    out.push({ id, text, done: Boolean(it?.done) });
  }
  return out;
}

export async function setTech(id, tech) {
  const db = await getDb();
  const row = await db.get('UPDATE events SET tech = ?, updated_at = ? WHERE id = ? RETURNING *', [JSON.stringify(tech), now(), Number(id)]);
  return row ? toEvent(row) : null;
}

// ── Notițe ──
const toNote = (r) => ({ id: Number(r.id), at: r.at, actor: r.actor, actorSlug: r.actor_slug || '', text: r.text });

export async function getNotes(eventId) {
  const db = await getDb();
  return (await db.all('SELECT * FROM event_notes WHERE event_id = ? ORDER BY at DESC, id DESC', [Number(eventId)])).map(toNote);
}

export async function addNote(eventId, { actor, actorSlug, text }) {
  const db = await getDb();
  const row = await db.get('INSERT INTO event_notes (event_id, at, actor, actor_slug, text) VALUES (?, ?, ?, ?, ?) RETURNING *', [
    Number(eventId),
    now(),
    actor,
    actorSlug || null,
    text,
  ]);
  return toNote(row);
}

export async function getNote(noteId) {
  const db = await getDb();
  const r = await db.get('SELECT * FROM event_notes WHERE id = ?', [Number(noteId)]);
  return r ? { ...toNote(r), eventId: Number(r.event_id) } : null;
}

export async function deleteNote(noteId) {
  const db = await getDb();
  await db.run('DELETE FROM event_notes WHERE id = ?', [Number(noteId)]);
}

// ── Planificarea clientului ──
// Clientul îl poate schimba până în ziua evenimentului, inclusiv. După aceea rămâne doar de citit.
export const questionnaireOpen = (e, today) => e.status === 'programat' && (!e.date || e.date >= today);

// Clientul salvează planificarea: răspunsurile și, până se blochează, planul serii.
export async function saveAnswers(token, input, today, { plan: planInput, lockDays = DEFAULT_LOCK_DAYS } = {}) {
  const e = await getEventByToken(token);
  if (!e) return { error: 'Pagina nu există.', status: 404 };
  if (!questionnaireOpen(e, today)) return { error: 'Chestionarul nu mai poate fi schimbat. Sună-ne dacă s-a schimbat ceva.', status: 409 };
  const answers = cleanAnswers(input);
  let plan = e.plan;
  if (planInput !== undefined) {
    if (planLocked(e.date, today, lockDays)) return { error: 'Programul și muzica nu se mai pot schimba de pe pagina ta. Scrie-ne și le schimbă DJ-ul.', status: 409 };
    plan = cleanPlan(planInput);
    if (!plan) return { error: 'Planul serii e invalid.', status: 400 };
  }
  const db = await getDb();
  const at = now();
  await db.run('UPDATE events SET q_answers = ?, plan = ?, q_saved_at = ?, updated_at = ? WHERE id = ?', [JSON.stringify(answers), JSON.stringify(plan), at, at, e.id]);
  return { event: { ...e, answers, plan, qSavedAt: at }, prevSavedAt: e.qSavedAt };
}

// Echipa (DJ-ul) schimbă planul oricând, și după ce s-a blocat pentru client, plus notițele doar pentru ea.
export async function saveTeamPlan(id, { plan: planInput, djNotes }) {
  const db = await getDb();
  const r = await db.get('SELECT id FROM events WHERE id = ?', [Number(id)]);
  if (!r) return { error: 'Evenimentul nu există.', status: 404 };
  const plan = cleanPlan(planInput);
  if (!plan) return { error: 'Planul serii e invalid.', status: 400 };
  await db.run('UPDATE events SET plan = ?, dj_notes = ?, updated_at = ? WHERE id = ?', [JSON.stringify(plan), String(djNotes ?? '').trim().slice(0, 3000), now(), Number(id)]);
  return { event: toEvent(await db.get('SELECT * FROM events WHERE id = ?', [Number(id)])) };
}

// Lista de pregătire: bifează sau debifează un lucru.
export async function setPrep(id, item, done) {
  const db = await getDb();
  return db.tx(async (t) => {
    const r = await t.get('SELECT prep FROM events WHERE id = ?', [Number(id)]);
    if (!r) return { error: 'Evenimentul nu există.', status: 404 };
    const prep = parse(r.prep, {});
    if (done) prep[item] = true;
    else delete prep[item];
    await t.run('UPDATE events SET prep = ?, updated_at = ? WHERE id = ?', [JSON.stringify(prep), now(), Number(id)]);
    return { prep };
  });
}

// Ce vede clientul pe pagina lui: fără echipă, fără notițe, fără lista tehnică.
export const publicEvent = (e) => ({
  plan: e.plan,
  title: e.title,
  type: e.type,
  date: e.date,
  location: e.location,
  clientName: e.clientName,
  status: e.status,
  answers: e.answers,
  qSavedAt: e.qSavedAt,
});

export async function eventIdForContract(contractId) {
  const db = await getDb();
  const r = await db.get('SELECT id FROM events WHERE contract_id = ?', [Number(contractId)]);
  return r ? Number(r.id) : null;
}

// Doar codul contractului (fără bani), pentru linkul de pe pagina evenimentului.
export async function contractCode(contractId) {
  if (!contractId) return '';
  const db = await getDb();
  const r = await db.get('SELECT code FROM contracts WHERE id = ?', [Number(contractId)]);
  return r?.code || '';
}
