// Fișa evenimentului: evenimentul, clientul lui (cererea), ofertele și contractul.
// Pe ecran contează statusul evenimentului (neconfirmat, confirmat, anulat). Etapa de mai jos rămâne doar
// pentru alerte: se calculează din ce s-a întâmplat, nu se alege.

import { getDb } from './db.js';
import { advanceFor } from './money.js';
import { toLead } from './store.js';
import { toEvent } from './events.js';
import { missingInfo, shownStatus } from './status.js';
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

// Etapa internă, pentru alerte. Pe ecran se vede doar statusul evenimentului: neconfirmat, confirmat, anulat.
export function stageOf({ lead, contract, offers, event }, today) {
  const liveContract = contract && contract.status !== 'anulat' ? contract : null;
  if (lead.status === 'pierdut' || event?.status === 'anulat' || (contract && !liveContract)) return 'pierdut';
  if (event?.status === 'terminat') return 'terminat';
  if (event?.status === 'draft' && !liveContract) return 'draft';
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
      `SELECT o.id, o.lead_id, o.status, o.discount, o.sent_at, o.agreed_at, o.created_at,
              COALESCE((SELECT SUM(qty * unit_price) FROM offer_items i WHERE i.offer_id = o.id), 0) AS subtotal
         FROM offers o WHERE o.lead_id IN (${marks}) ORDER BY o.id`,
      leadIds
    ),
    db.all(`SELECT * FROM contracts WHERE lead_id IN (${marks}) ORDER BY id`, leadIds),
    db.all(`SELECT * FROM events WHERE lead_id IN (${marks}) ORDER BY id`, leadIds),
  ]);
  const offers = {};
  for (const r of offerRows) {
    (offers[Number(r.lead_id)] ||= []).push({ id: Number(r.id), status: r.status, total: offerTotal(r), sentAt: r.sent_at || '', agreedAt: r.agreed_at || '', createdAt: r.created_at });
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
  c.missing = c.event ? missingInfo(c.event, today) : [];
  c.date = c.event?.date || lead.date || '';
  return c;
}

// Oferta care devine contract dacă pui evenimentul pe „Confirmat” (sau null). La fel ca openOfferFor din sales.js.
export function offerFor(c) {
  if (c.contract) return null;
  const o = c.offers.filter((x) => x.status === 'ciorna' || x.status === 'trimisa').at(-1);
  return o && o.total > 0 ? { id: o.id, total: o.total, advance: advanceFor(o.total) } : null;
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

// Alertele de pe Acasă: din etapa fiecărei fișe, cea mai urgentă prima. Doar lucruri de făcut acum: draft-uri de terminat,
// clienți care așteaptă un telefon, o ofertă sau un răspuns, contracte, planificări și plăți.
// `settings`: termenele de plată din Setări, la Firma. `boss`: contractul îl face și banii îi urmărește doar el.
export function todoList(clients, today, { settings = { advanceDays: 7, balanceDays: 0 }, boss = true, nowMs = Date.now() } = {}) {
  const todo = [];
  for (const c of clients) {
    const l = c.lead;
    const name = l.name;
    const add = (rank, text, note = '', tab = '') => todo.push({ rank, id: l.id, name, status: shownStatus(c.status, c.missing), text, note, tab });
    const openOffer = c.offers.filter((o) => o.status === 'ciorna' || o.status === 'trimisa').at(-1);
    const makeOffer = (note) => (openOffer?.total ? add(3, `Trimite oferta pentru ${name}`, 'e făcută, dar netrimisă', 'oferta') : add(3, `Fă oferta pentru ${name}`, note, 'oferta'));
    if (openOffer?.agreedAt && !c.contract && c.status !== 'draft' && c.stage !== 'pierdut') {
      if (boss) add(0.5, `Generează contractul pentru ${name}`, 'clientul a acceptat oferta', 'oferta');
    } else {
      switch (c.stage) {
        case 'draft':
          add(2.5, `Termină „${c.event.title}”`, c.missing.length ? `lipsește ${c.missing.join(', ')}` : 'e complet, trece-l pe Neconfirmat');
          break;
        case 'nou': {
          // Evenimentele puse de mână în calendar n-au pe cine suna: urmează direct oferta.
          if (l.source === 'manual') {
            makeOffer('evenimentul e neconfirmat');
            break;
          }
          const d = daysSince(l.createdAt, nowMs);
          add(0, `De sunat: ${name}`, [d >= 1 ? `așteaptă de ${zile(d)}` : 'a scris azi', l.contactWhen && `preferă: ${l.contactWhen}`].filter(Boolean).join(' · '));
          break;
        }
        case 'sunat':
          if (openOffer?.total) makeOffer('');
          else add(3, `Fă oferta sau stabilește întâlnirea cu ${name}`, 'ați vorbit la telefon');
          break;
        case 'intalnire': {
          const day = l.meetingAt.slice(0, 10);
          const hour = l.meetingAt.slice(11, 16);
          if (day === today) add(1, `Întâlnire azi${hour ? ` la ${hour}` : ''} cu ${name}`);
          else if (day < today) makeOffer('întâlnirea a avut loc');
          break;
        }
        case 'oferta': {
          const sent = c.offers.filter((o) => o.sentAt).map((o) => o.sentAt).sort().at(-1);
          const d = sent ? daysSince(sent, nowMs) : 0;
          if (d >= 3) add(4, `Revino la ${name}`, `oferta e trimisă de ${zile(d)}, ${l.seenAt > sent ? 'clientul a deschis-o' : 'clientul n-a deschis-o'}`, 'oferta');
          break;
        }
        case 'trecut':
          add(8, `${c.event.title} a trecut neconfirmat`, boss ? 'pune-l pe Terminat sau pe Anulat' : 'pune-l pe Anulat, dacă n-a avut loc');
          break;
        case 'avans':
        case 'confirmat': {
          const e = c.event;
          const left = e?.date ? daysTo(e.date, today) : null;
          if (left !== null && left <= 30 && !e.qSavedAt) add(6, `Cere planificarea de la ${name}`, left === 0 ? 'evenimentul e azi' : `evenimentul e peste ${zile(left)}`, 'planificare');
          break;
        }
        default:
      }
    }
    // Banii: din ziua termenului, până îi bifezi.
    const k = c.contract;
    if (!boss || !k || k.status === 'anulat' || c.stage === 'pierdut') continue;
    const due = paymentPlan(k, c.event?.date || '', settings).filter((x) => !x.paid && x.due && x.due <= today);
    if (due.length) add(5, `Verifică ${due.length > 1 ? 'plata' : due[0].the} de la ${name}`, due[0].due === today ? 'termenul e azi' : `termenul a fost ${fmtDayShort(due[0].due)}`, 'oferta');
  }
  return todo.sort((a, b) => a.rank - b.rank);
}

// Întâlnirile din următoarele zile (fără azi: cele de azi sunt la alerte).
export function upcomingMeetings(clients, today, days = 7) {
  return clients
    .filter((c) => c.stage === 'intalnire' && c.lead.meetingAt.slice(0, 10) > today && daysTo(c.lead.meetingAt.slice(0, 10), today) <= days)
    .sort((a, b) => (a.lead.meetingAt < b.lead.meetingAt ? -1 : 1));
}
