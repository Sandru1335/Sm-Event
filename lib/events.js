// Evenimentele: ce vede echipa (fără bani), chestionarul clientului, lista tehnică și notițele.
// Fiecare fișă (client) are exact un eveniment. Pornește neconfirmat; contractul îl confirmă singur,
// iar boss-ul sau echipa îl pot confirma și cu mâna. Oricine din echipă poate adăuga sau șterge un eveniment fără contract.

import crypto from 'node:crypto';
import { getDb, now } from './db.js';
import { cleanAnswers } from './questionnaire.js';
import { cleanPlan, planLocked, DEFAULT_LOCK_DAYS } from './plan.js';
import { chargeDepreciation, clearDepreciation, addContractPay } from './finance.js';

export const EVENT_STATUSES = ['neconfirmat', 'confirmat', 'anulat'];
export const EVENT_STATUS_LABEL = { neconfirmat: 'Neconfirmat', confirmat: 'Confirmat', anulat: 'Anulat' };

// Evenimentul a avut loc: confirmat și cu data trecută. De atunci amortizarea se scade definitiv.
export const isDone = (e, today) => e.status === 'confirmat' && Boolean(e.date) && e.date < today;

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
    status: r.state,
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

export async function insertEvent(t, e) {
  const at = now();
  const row = await t.get(
    `INSERT INTO events (contract_id, lead_id, title, event_type, event_date, arrive_time, start_time, end_time, location, address, guests,
                         client_name, client_phone, client_email, crew, crew_roles, state, brief, tech, q_token, created_at, updated_at)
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
      e.status || 'neconfirmat',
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
  const tech = items.map((i) => ({ id: newItemId(), text: Number(i.qty) > 1 ? `${i.name} × ${Number(i.qty)}` : i.name, done: false }));
  const state = c.status === 'anulat' ? 'anulat' : 'confirmat';
  // Fișa are deja evenimentul ei (neconfirmat): contractul îl confirmă, nu face altul.
  const own = c.lead_id == null ? null : await t.get('SELECT * FROM events WHERE lead_id = ? AND contract_id IS NULL ORDER BY id LIMIT 1', [c.lead_id]);
  if (own) {
    const crew = parse(own.crew, []);
    await t.run(
      `UPDATE events SET contract_id = ?, state = ?, event_date = ?, client_name = ?, crew = ?, tech = ?, updated_at = ? WHERE id = ?`,
      [contractId, state, c.event_date || own.event_date, c.client_name || own.client_name, JSON.stringify(crew.length ? crew : c.dj_slug ? [c.dj_slug] : []), JSON.stringify(parse(own.tech, []).length ? parse(own.tech, []) : tech), now(), Number(own.id)]
    );
    if (withPay) await addContractPay(t, Number(own.id), c.dj_slug, Number(c.dj_fee));
    return Number(own.id);
  }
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
    status: state,
    tech,
  });
  if (withPay) await addContractPay(t, id, c.dj_slug, Number(c.dj_fee));
  return id;
}

// Eveniment nou din calendar (boss sau echipă). Primește și fișa lui, ca să apară în Evenimente. Întoarce { id, leadId }.
export async function createEvent(e) {
  const db = await getDb();
  return db.tx(async (t) => {
    let leadId = e.leadId ?? null;
    if (!leadId) {
      const at = now();
      const lead = await t.get(
        `INSERT INTO leads (portal_token, created_at, updated_at, source, client_name, phone, email, event_date, event_type, location, guests, status)
         VALUES (?, ?, ?, 'manual', ?, ?, ?, ?, ?, ?, ?, 'nou') RETURNING id`,
        [crypto.randomBytes(18).toString('base64url'), at, at, e.clientName || e.title || 'Eveniment', e.clientPhone || '', e.clientEmail || '', e.date || null, e.type || e.title || '', e.location || '', e.guests ?? null]
      );
      leadId = Number(lead.id);
    }
    // Felul evenimentului (pentru planul serii) se ia din titlu: „Nuntă Ana și Mihai”.
    const id = await insertEvent(t, { ...e, leadId, type: e.type || e.title, title: e.title || makeTitle(e.type, e.clientName) });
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
  if (!includeCancelled) where.push("state <> 'anulat'");
  const rows = await db.all(
    `SELECT * FROM events ${where.length ? `WHERE ${where.join(' AND ')}` : ''} ORDER BY event_date, start_time, id LIMIT ${Number(limit)}`,
    params
  );
  const list = rows.map(toEvent);
  return member ? list.filter((e) => e.crew.includes(member)) : list;
}

export async function upcomingEvents(today, { member, limit = 8 } = {}) {
  const list = await getEvents({ from: today, member, includeCancelled: false });
  return list.slice(0, limit);
}


// Detaliile pe care le schimbă boss-ul. Data se păstrează și pe contract; datele comune se copiază pe fișă.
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
  status: 'state',
  brief: 'brief',
};

export async function updateEvent(id, f) {
  const db = await getDb();
  return db.tx(async (t) => {
    const r = await t.get('SELECT * FROM events WHERE id = ?', [Number(id)]);
    if (!r) return { error: 'Evenimentul nu există.', status: 404 };
    const sets = [];
    const params = [];
    // Felul evenimentului (pentru planul serii) se ia din titlu: „Nuntă Ana și Mihai”.
    if (f.title) f.type = f.title;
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
    // Amortizarea scăzută definitiv se șterge dacă evenimentul nu mai e confirmat sau se mută în viitor.
    const next = { state: f.status ?? r.state, date: f.date !== undefined ? f.date || null : r.event_date };
    if (next.state !== 'confirmat' || !next.date || next.date >= at.slice(0, 10)) await clearDepreciation(t, Number(id));
    if (f.date !== undefined && r.contract_id) {
      await t.run('UPDATE contracts SET event_date = ?, updated_at = ? WHERE id = ?', [f.date || null, at, r.contract_id]);
    }
    if (r.lead_id) {
      const LEAD = { date: 'event_date', type: 'event_type', location: 'location', guests: 'guests', clientName: 'client_name', clientPhone: 'phone', clientEmail: 'email' };
      const ls = [];
      const lp = [];
      for (const [k, col] of Object.entries(LEAD)) {
        if (f[k] === undefined || (k === 'clientName' && !f[k])) continue;
        ls.push(`${col} = ?`);
        lp.push(k === 'date' ? f[k] || null : f[k]);
      }
      if (f.status) {
        ls.push('status = ?');
        lp.push(f.status === 'anulat' ? 'pierdut' : f.status === 'confirmat' ? 'confirmat' : 'nou');
      }
      if (ls.length) await t.run(`UPDATE leads SET ${ls.join(', ')}, updated_at = ? WHERE id = ?`, [...lp, at, r.lead_id]);
    }
    return { event: toEvent(await t.get('SELECT * FROM events WHERE id = ?', [Number(id)])) };
  });
}

// Contract anulat: evenimentul se anulează. Contract reactivat: evenimentul revine la „confirmat”.
export async function syncEventWithContract(t, contractId, contractStatus) {
  if (contractStatus === 'anulat') {
    const ev = await t.get('SELECT id FROM events WHERE contract_id = ?', [contractId]);
    if (ev) await clearDepreciation(t, Number(ev.id));
    await t.run("UPDATE events SET state = 'anulat', updated_at = ? WHERE contract_id = ?", [now(), contractId]);
  } else {
    await t.run("UPDATE events SET state = 'confirmat', updated_at = ? WHERE contract_id = ? AND state = 'anulat'", [now(), contractId]);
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
export const questionnaireOpen = (e, today) => e.status !== 'anulat' && (!e.date || e.date >= today);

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

// Șterge evenimentul cu fișa lui (ofertele, notițele, echipamentul, onorariile).
// Cele cu contract rămân: contractul se păstrează pentru contabilitate, deci evenimentul se anulează, nu se șterge.
export async function deleteEvent(id) {
  const db = await getDb();
  const r = await db.get('SELECT id, title, lead_id, contract_id FROM events WHERE id = ?', [Number(id)]);
  if (!r) return { error: 'Evenimentul nu există.', status: 404 };
  if (r.contract_id) return { error: 'Evenimentul are contract, deci nu se poate șterge. Pune-l pe „Anulat”.', status: 409 };
  if (r.lead_id != null) {
    const { deleteLead } = await import('./store.js');
    const x = await deleteLead(r.lead_id);
    if (x.error) return x.status === 409 ? { error: 'Evenimentul are contract, deci nu se poate șterge. Pune-l pe „Anulat”.', status: 409 } : x;
    return { ok: true, title: r.title };
  }
  await db.tx(async (t) => {
    for (const table of ['event_notes', 'event_gear', 'event_pay', 'event_depreciation']) await t.run(`DELETE FROM ${table} WHERE event_id = ?`, [Number(id)]);
    await t.run('UPDATE expenses SET event_id = NULL WHERE event_id = ?', [Number(id)]);
    await t.run('DELETE FROM events WHERE id = ?', [Number(id)]);
  });
  return { ok: true, title: r.title };
}

// O dată pe zi (cron): evenimentele confirmate care au avut loc își scad amortizarea definitiv.
export async function settleDoneEvents(today) {
  const db = await getDb();
  const rows = await db.all(
    "SELECT id FROM events WHERE state = 'confirmat' AND event_date < ? AND id NOT IN (SELECT event_id FROM event_depreciation) ORDER BY id LIMIT 200",
    [today]
  );
  for (const r of rows) await db.tx((t) => chargeDepreciation(t, Number(r.id)));
  return { settled: rows.length };
}
