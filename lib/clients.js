// Fișa evenimentului: evenimentul, clientul lui (cererea), ofertele și contractul.
// Pe ecran contează statusul evenimentului (neconfirmat, confirmat, anulat). Etapa de mai jos rămâne doar
// pentru „De făcut”: se calculează din ce s-a întâmplat, nu se alege.

import { getDb } from './db.js';
import { advanceFor } from './money.js';
import { toLead } from './store.js';
import { toEvent } from './events.js';
import { fmtDayShort, plural } from './dates.js';
import { paymentPlan } from './payments.js';

const toContract = (r) => ({
  id: Number(r.id),
  code: r.code,
  status: r.status,
  total: Number(r.total),
  advance: Number(r.advance),
  advancePaid: Boolean(Number(r.advance_paid)),
  balancePaid: Boolean(Number(r.balance_paid)),
  signedName: r.signed_name || '',
  signedAt: r.signed_at || '',
  createdAt: r.created_at,
});

const offerTotal = (r) => Math.max(0, Number(r.subtotal) - Number(r.discount));

// Etapa internă, pentru „De făcut”. Pe ecran se vede doar statusul evenimentului: neconfirmat, confirmat, anulat.
export function stageOf({ lead, contract, offers, event }, today) {
  const liveContract = contract && contract.status !== 'anulat' ? contract : null;
  if (lead.status === 'pierdut' || event?.status === 'anulat' || (contract && !liveContract)) return 'pierdut';
  if (event?.status === 'terminat') return 'terminat';
  if (event?.status === 'neconfirmat' && !liveContract && event.date && event.date < today) return 'trecut';
  if (event?.status === 'confirmat' || liveContract) {
    if (event?.date && event.date < today) return 'terminat';
    return liveContract && liveContract.advance > 0 && !liveContract.advancePaid ? 'avans' : 'confirmat';
  }
  if (offers.some((o) => o.status === 'trimisa')) return 'oferta';
  if (lead.meetingAt) return 'intalnire';
  if (lead.status === 'contactat' || lead.status === 'oferta') return 'sunat';
  return 'nou';
}

// Ultimul contract și ultimul eveniment ai fiecărui client.
async function related(db, leadIds) {
  if (!leadIds.length) return { offers: {}, contracts: {}, events: {} };
  const marks = leadIds.map(() => '?').join(', ');
  const [offerRows, contractRows, eventRows] = await Promise.all([
    db.all(
      `SELECT o.id, o.lead_id, o.status, o.discount, o.sent_at, o.created_at,
              COALESCE((SELECT SUM(qty * unit_price) FROM offer_items i WHERE i.offer_id = o.id), 0) AS subtotal
         FROM offers o WHERE o.lead_id IN (${marks}) ORDER BY o.id`,
      leadIds
    ),
    db.all(`SELECT * FROM contracts WHERE lead_id IN (${marks}) ORDER BY id`, leadIds),
    db.all(`SELECT * FROM events WHERE lead_id IN (${marks}) ORDER BY id`, leadIds),
  ]);
  const offers = {};
  for (const r of offerRows) {
    (offers[Number(r.lead_id)] ||= []).push({ id: Number(r.id), status: r.status, total: offerTotal(r), sentAt: r.sent_at || '', createdAt: r.created_at });
  }
  const contracts = {};
  for (const r of contractRows) contracts[Number(r.lead_id)] = toContract(r);
  const events = {};
  for (const r of eventRows) events[Number(r.lead_id)] = toEvent(r);
  return { offers, contracts, events };
}

function build(lead, rel, today) {
  const c = {
    lead,
    offers: rel.offers[lead.id] || [],
    contract: rel.contracts[lead.id] || null,
    event: rel.events[lead.id] || null,
  };
  c.stage = stageOf(c, today);
  c.status = c.event?.status || 'neconfirmat';
  c.date = c.event?.date || lead.date || '';
  return c;
}

// Oferta care devine contract dacă pui evenimentul pe „Confirmat” (sau null). La fel ca openOfferFor din sales.js.
export function offerFor(c) {
  if (c.contract) return null;
  const o = c.offers.filter((x) => x.status === 'ciorna' || x.status === 'trimisa').at(-1);
  return o && o.total > 0 ? { total: o.total, advance: advanceFor(o.total) } : null;
}

// Toți clienții, cu etapa lor. `q` caută în titlu, nume, telefon și email.
export async function getClients(today, { q = '' } = {}) {
  const db = await getDb();
  const needle = q.trim().toLowerCase();
  let rows = await db.all('SELECT l.*, (SELECT MAX(e.title) FROM events e WHERE e.lead_id = l.id) AS title FROM leads l ORDER BY l.created_at DESC, l.id DESC LIMIT 2000');
  if (needle) {
    const digits = needle.replace(/\D/g, '');
    rows = rows.filter(
      (r) =>
        r.client_name.toLowerCase().includes(needle) ||
        (r.title || '').toLowerCase().includes(needle) ||
        (r.email || '').toLowerCase().includes(needle) ||
        (digits.length >= 3 && r.phone.replace(/\D/g, '').includes(digits))
    );
  }
  const leads = rows.map(toLead);
  const rel = await related(db, leads.map((l) => l.id));
  return leads.map((l) => build(l, rel, today));
}

export async function getClient(id, today) {
  const db = await getDb();
  const r = await db.get('SELECT * FROM leads WHERE id = ?', [Number(id)]);
  if (!r) return null;
  const lead = toLead(r);
  return build(lead, await related(db, [lead.id]), today);
}

// Fișa unui eveniment duce la clientul lui.
export async function leadIdForEvent(eventId) {
  const db = await getDb();
  const r = await db.get('SELECT lead_id FROM events WHERE id = ?', [Number(eventId)]);
  return r?.lead_id == null ? null : Number(r.lead_id);
}

const DAY = 864e5;
const daysSince = (iso, nowMs) => Math.floor((nowMs - Date.parse(iso)) / DAY);
const daysTo = (day, today) => Math.round((Date.parse(day) - Date.parse(today)) / DAY);

const zile = (n) => plural(n, 'zi', 'zile');

// „De făcut”: din etapa fiecărei fișe, cel mai urgent primul. Doar lucruri de făcut acum.
// `settings`: termenele de plată din Setări, la Firma.
export function todoList(clients, today, nowMs = Date.now(), settings = { advanceDays: 7, balanceDays: 0 }) {
  const todo = [];
  for (const c of clients) {
    const l = c.lead;
    const name = l.name;
    switch (c.stage) {
      case 'nou': {
        // Doar cererile venite de la clienți; evenimentele puse de mână în calendar n-au pe cine suna.
        if (l.source === 'manual') break;
        const d = daysSince(l.createdAt, nowMs);
        todo.push({ rank: 0, id: l.id, name, text: `De sunat: ${name}`, note: [d >= 1 ? `așteaptă de ${zile(d)}` : 'a scris azi', l.contactWhen && `preferă: ${l.contactWhen}`].filter(Boolean).join(' · ') });
        break;
      }
      case 'sunat':
        todo.push({ rank: 3, id: l.id, text: `Fă oferta sau stabilește întâlnirea cu ${name}`, note: 'ați vorbit la telefon' });
        break;
      case 'intalnire': {
        const day = l.meetingAt.slice(0, 10);
        const hour = l.meetingAt.slice(11, 16);
        if (day === today) todo.push({ rank: 1, id: l.id, text: `Întâlnire azi${hour ? ` la ${hour}` : ''} cu ${name}`, note: '' });
        else if (day < today) todo.push({ rank: 2, tab: 'oferta', id: l.id, text: `Fă oferta pentru ${name}`, note: 'întâlnirea a avut loc' });
        break;
      }
      case 'oferta': {
        const sent = c.offers.filter((o) => o.sentAt).map((o) => o.sentAt).sort().at(-1);
        const d = sent ? daysSince(sent, nowMs) : 0;
        if (d >= 3) todo.push({ rank: 4, tab: 'oferta', id: l.id, text: `Revino la ${name}`, note: `oferta e trimisă de ${zile(d)}, ${l.seenAt > sent ? 'clientul a deschis-o' : 'clientul n-a deschis-o'}` });
        break;
      }
      case 'trecut':
        todo.push({ rank: 8, id: l.id, text: `${c.event.title} a trecut neconfirmat`, note: 'pune-l pe Terminat sau pe Anulat' });
        break;
      case 'avans':
      case 'confirmat': {
        const e = c.event;
        if (e && e.date && daysTo(e.date, today) <= 30 && !e.qSavedAt) {
          todo.push({ rank: 6, tab: 'planificare', id: l.id, text: `Cere planificarea de la ${name}`, note: daysTo(e.date, today) === 0 ? 'evenimentul e azi' : `evenimentul e peste ${zile(daysTo(e.date, today))}` });
        }
        break;
      }
      default:
    }
    // Banii: din ziua termenului, până îi bifezi.
    const k = c.contract;
    if (!k || k.status === 'anulat' || c.stage === 'pierdut') continue;
    const due = paymentPlan(k, c.event?.date || '', settings).filter((x) => !x.paid && x.due && x.due <= today);
    if (due.length) {
      const what = due.length > 1 ? 'plata' : due[0].the;
      todo.push({ rank: 5, tab: 'oferta', id: l.id, text: `Verifică ${what} de la ${name}`, note: due[0].due === today ? 'termenul e azi' : `termenul a fost ${fmtDayShort(due[0].due)}` });
    }
  }
  return todo.sort((a, b) => a.rank - b.rank);
}

// Întâlnirile din următoarele zile (fără azi: cele de azi sunt în „De făcut”).
export function upcomingMeetings(clients, today, days = 7) {
  return clients
    .filter((c) => c.stage === 'intalnire' && c.lead.meetingAt.slice(0, 10) > today && daysTo(c.lead.meetingAt.slice(0, 10), today) <= days)
    .sort((a, b) => (a.lead.meetingAt < b.lead.meetingAt ? -1 : 1));
}
