// Fișa clientului: un client (o cerere) cu ofertele, contractul și evenimentul lui.
// Etapa nu se ține minte separat: se calculează din ce s-a întâmplat, ca să nu rămână niciodată în urmă.
// Nou, Sunat, Întâlnire și Pierdut le alege boss-ul. Restul se schimbă singure: oferta trimisă, contractul, avansul, data trecută.

import { getDb } from './db.js';
import { toLead } from './store.js';
import { toEvent } from './events.js';

export const STAGES = [
  { key: 'nou', label: 'Nou', hint: 'De sunat' },
  { key: 'sunat', label: 'Sunat', hint: 'De stabilit întâlnirea' },
  { key: 'intalnire', label: 'Întâlnire', hint: 'Întâlnirea stabilită' },
  { key: 'oferta', label: 'Ofertă trimisă', hint: 'Așteptăm răspunsul' },
  { key: 'avans', label: 'Așteaptă avansul', hint: 'Contract făcut, avans neîncasat' },
  { key: 'confirmat', label: 'Confirmat', hint: 'Avans încasat, urmează evenimentul' },
  { key: 'terminat', label: 'Terminat', hint: 'Evenimentul a avut loc' },
];
export const LOST = { key: 'pierdut', label: 'Pierdut' };
export const STAGE_LABEL = Object.fromEntries([...STAGES, LOST].map((s) => [s.key, s.label]));

// Etapele pe care le mută boss-ul cu mâna. Celelalte vin din ofertă, contract și dată.
export const MANUAL_STAGES = ['nou', 'sunat', 'intalnire', 'pierdut'];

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

export function stageOf({ lead, offers, contract, event }, today) {
  if (lead.status === 'pierdut') return 'pierdut';
  const liveContract = contract && contract.status !== 'anulat' ? contract : null;
  const liveEvent = event && event.status !== 'anulat' ? event : null;
  if (!liveContract && !liveEvent && (contract || event)) return 'pierdut';
  if (liveEvent && (liveEvent.status === 'terminat' || (liveEvent.date && liveEvent.date < today))) return 'terminat';
  if (liveContract) return liveContract.advance > 0 && !liveContract.advancePaid ? 'avans' : 'confirmat';
  if (liveEvent) return 'confirmat';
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
  c.date = c.event?.date || lead.date || '';
  return c;
}

// Toți clienții, cu etapa lor. `q` caută în nume, telefon și email.
export async function getClients(today, { q = '' } = {}) {
  const db = await getDb();
  const needle = q.trim().toLowerCase();
  let rows = await db.all('SELECT * FROM leads ORDER BY created_at DESC, id DESC LIMIT 2000');
  if (needle) {
    const digits = needle.replace(/\D/g, '');
    rows = rows.filter(
      (r) =>
        r.client_name.toLowerCase().includes(needle) ||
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

// Ce s-a întâmplat cu un client, de la cerere încoace. Cel mai nou primul.
export function timeline(c) {
  const t = [];
  const l = c.lead;
  t.push({ at: l.createdAt, text: l.source === 'site' ? 'A trimis formularul de pe site' : l.source === 'manual' ? 'Adăugat de boss, fără ofertă' : 'Adăugat de boss' });
  for (const o of c.offers) {
    t.push({ at: o.createdAt, text: 'Ofertă începută' });
    if (o.sentAt) t.push({ at: o.sentAt, text: 'Ofertă trimisă' });
  }
  if (c.contract) t.push({ at: c.contract.createdAt, text: `Contract ${c.contract.code}` });
  if (c.contract?.signedAt) t.push({ at: c.contract.signedAt, text: `A acceptat oferta pe pagina lui (${c.contract.signedName})` });
  if (c.event?.qSavedAt) t.push({ at: c.event.qSavedAt, text: 'A completat planificarea' });
  for (const x of c.autoSent || []) t.push(x);
  return t.filter((x) => x.at).sort((a, b) => (a.at < b.at ? 1 : -1));
}

const DAY = 864e5;
const daysSince = (iso, nowMs) => Math.floor((nowMs - Date.parse(iso)) / DAY);
const daysTo = (day, today) => Math.round((Date.parse(day) - Date.parse(today)) / DAY);

// „De făcut azi”: ce are boss-ul de făcut, din etapele clienților. Cel mai urgent primul.
export function todoList(clients, today, nowMs = Date.now()) {
  const todo = [];
  for (const c of clients) {
    const l = c.lead;
    const name = l.name;
    switch (c.stage) {
      case 'nou': {
        const d = daysSince(l.createdAt, nowMs);
        todo.push({ rank: 0, id: l.id, text: `Sună-l pe ${name}`, note: [d >= 1 ? `așteaptă de ${d} ${d === 1 ? 'zi' : 'zile'}` : 'a scris azi', l.contactWhen && `preferă: ${l.contactWhen}`].filter(Boolean).join(' · ') });
        break;
      }
      case 'sunat':
        todo.push({ rank: 3, id: l.id, text: `Stabilește întâlnirea cu ${name}`, note: '' });
        break;
      case 'intalnire': {
        const day = l.meetingAt.slice(0, 10);
        const hour = l.meetingAt.slice(11, 16);
        if (day === today) todo.push({ rank: 1, id: l.id, text: `Întâlnire azi${hour ? ` la ${hour}` : ''} cu ${name}`, note: '' });
        else if (day < today) todo.push({ rank: 2, id: l.id, text: `Fă oferta pentru ${name}`, note: 'întâlnirea a avut loc' });
        break;
      }
      case 'oferta': {
        const sent = c.offers.filter((o) => o.sentAt).map((o) => o.sentAt).sort().at(-1);
        const d = sent ? daysSince(sent, nowMs) : 0;
        if (d >= 3) todo.push({ rank: 4, id: l.id, text: `Revino la ${name}`, note: `oferta e trimisă de ${d} zile` });
        break;
      }
      case 'avans':
        todo.push({ rank: 5, id: l.id, text: `Verifică avansul de la ${name}`, note: '' });
        break;
      case 'confirmat': {
        const e = c.event;
        if (e && e.date && daysTo(e.date, today) <= 30 && !e.qSavedAt) {
          todo.push({ rank: 6, id: l.id, text: `${name} n-a completat planificarea`, note: `evenimentul e în ${daysTo(e.date, today)} zile` });
        }
        break;
      }
      default:
    }
    // Restul de plată: cu o săptămână înainte de eveniment, până îl bifezi.
    const k = c.contract;
    const day = c.event?.date || '';
    if ((c.stage === 'confirmat' || c.stage === 'terminat') && k && k.status !== 'anulat' && k.total > k.advance && !k.balancePaid && day && daysTo(day, today) <= 7) {
      const d = daysTo(day, today);
      todo.push({ rank: 7, id: l.id, text: `Verifică plata de la ${name}`, note: d > 0 ? `evenimentul e în ${d} ${d === 1 ? 'zi' : 'zile'}` : d === 0 ? 'evenimentul e azi' : 'evenimentul a trecut' });
    }
  }
  return todo.sort((a, b) => a.rank - b.rank);
}

// Întâlnirile din următoarele zile (fără azi: cele de azi sunt în „De făcut azi”).
export function upcomingMeetings(clients, today, days = 7) {
  return clients
    .filter((c) => c.stage === 'intalnire' && c.lead.meetingAt.slice(0, 10) > today && daysTo(c.lead.meetingAt.slice(0, 10), today) <= days)
    .sort((a, b) => (a.lead.meetingAt < b.lead.meetingAt ? -1 : 1));
}
