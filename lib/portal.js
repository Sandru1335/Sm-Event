// Pagina clientului (/client/…): un singur link, pe care clientul îl primește pe WhatsApp.
// Vede oferta, o acceptă, vede ce are de plătit, completează planificarea serii și își cunoaște echipa.
// Nu are cont și nici parolă: linkul e secretul, ca la linkurile de dinainte.

import { getDb, now } from './db.js';
import { toLead, getMembers, publicMember } from './store.js';
import { getOffer, getContract, confirmOffer, signContract } from './sales.js';
import { toEvent, publicEvent, questionnaireOpen } from './events.js';

export const PORTAL_TABS = [
  ['oferta', 'Oferta'],
  ['contract', 'Contract'],
  ['plati', 'Plăți'],
  ['planificare', 'Planificare'],
  ['echipa', 'Echipa ta'],
];

// Datele de plată și textul contractului, din Setări.
export const PORTAL_DEFAULTS = { beneficiary: '', iban: '', bank: '', advanceDays: 7, balanceDays: 0, terms: '' };

export async function getPortalSettings() {
  const db = await getDb();
  const r = await db.get("SELECT value FROM settings WHERE key = 'portal'");
  try {
    return { ...PORTAL_DEFAULTS, ...(r ? JSON.parse(r.value) : {}) };
  } catch {
    return { ...PORTAL_DEFAULTS };
  }
}

export async function setPortalSettings(s) {
  const db = await getDb();
  await db.run(
    `INSERT INTO settings (key, value, updated_at) VALUES ('portal', ?, ?)
     ON CONFLICT (key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`,
    [JSON.stringify({ ...PORTAL_DEFAULTS, ...s }), now()]
  );
}

const validToken = (t) => /^[A-Za-z0-9_-]{20,64}$/.test(String(t || ''));

function addDays(day, n) {
  const d = new Date(`${day}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

// Avansul și restul, cu termenele lor. Avansul: la câteva zile după contract. Restul: înainte de eveniment.
export function paymentPlan(contract, eventDate, settings) {
  if (!contract) return [];
  const plan = [];
  if (contract.advance > 0) {
    plan.push({ key: 'avans', label: 'Avans', amount: contract.advance, due: addDays(contract.createdAt.slice(0, 10), settings.advanceDays), paid: contract.advancePaid });
  }
  const rest = contract.total - contract.advance;
  if (rest > 0) {
    plan.push({
      key: 'rest',
      label: contract.advance > 0 ? 'Restul' : 'Plata',
      amount: rest,
      due: eventDate ? addDays(eventDate, -settings.balanceDays) : '',
      paid: contract.balancePaid,
    });
  }
  return plan;
}

// Oferta pe care o vede clientul: cea acceptată, altfel ultima trimisă. Boss-ul vede și ciorna (previzualizare).
function pickOffer(rows, preview) {
  const by = (st) => rows.filter((o) => o.status === st).at(-1);
  return by('acceptata') || by('trimisa') || (preview ? by('ciorna') : null) || by('refuzata') || null;
}

// Tot ce vede clientul, fără sumele interne (onorarii, profit, notițe).
export async function getPortal(token, { preview = false, today } = {}) {
  if (!validToken(token)) return null;
  const db = await getDb();
  const leadRow = await db.get('SELECT * FROM leads WHERE portal_token = ?', [token]);
  if (!leadRow) return null;
  const lead = toLead(leadRow);
  const [offerRows, contractRow, eventRow, settings] = await Promise.all([
    db.all('SELECT id, status FROM offers WHERE lead_id = ? ORDER BY id', [lead.id]),
    db.get('SELECT id FROM contracts WHERE lead_id = ? ORDER BY id DESC LIMIT 1', [lead.id]),
    db.get('SELECT * FROM events WHERE lead_id = ? ORDER BY id DESC LIMIT 1', [lead.id]),
    getPortalSettings(),
  ]);

  const picked = pickOffer(offerRows, preview);
  let offer = null;
  if (picked) {
    const full = await getOffer(picked.id);
    const { djFee, lead: _l, contract: _c, token: _t, ...rest } = full;
    const expired = rest.status === 'refuzata' || (rest.status === 'trimisa' && rest.validUntil && today && rest.validUntil < today);
    offer = { ...rest, expired };
  }

  let contract = null;
  if (contractRow) {
    const c = await getContract(contractRow.id);
    contract = {
      id: c.id,
      code: c.code,
      status: c.status,
      total: c.total,
      advance: c.advance,
      advancePaid: c.advancePaid,
      balancePaid: c.balancePaid,
      signedName: c.signedName,
      signedAt: c.signedAt,
      createdAt: c.createdAt,
      dj: c.dj,
    };
  }

  // Clientul vede evenimentul (planificarea, echipa) abia după ce e confirmat.
  const event = eventRow && eventRow.state === 'confirmat' ? toEvent(eventRow) : null;
  const date = event?.date || lead.date;

  // Echipa: cine e trecut la eveniment, altfel DJ-ul din contract sau din ofertă.
  const slugs = event?.crew?.length ? event.crew : [contract?.dj || offer?.dj].filter(Boolean);
  const members = slugs.length ? await getMembers() : [];
  const team = slugs
    .map((s) => members.find((m) => m.slug === s))
    .filter(Boolean)
    .map(publicMember);

  return {
    token,
    preview,
    lead: { id: lead.id, name: lead.name, type: lead.type, date, location: event?.location || lead.location, guests: event?.guests ?? lead.guests },
    offer,
    contract,
    event: event ? { ...publicEvent(event), qToken: event.qToken, open: questionnaireOpen(event, today || '') } : null,
    payments: paymentPlan(contract, date, settings),
    pay: { beneficiary: settings.beneficiary, iban: settings.iban, bank: settings.bank },
    terms: settings.terms,
    team,
  };
}

// Ce file are pagina acum. Oferta și contractul apar odată cu oferta; plățile cu contractul;
// planificarea cu evenimentul; echipa când știm cine vine.
export function portalTabs(p) {
  const show = {
    oferta: Boolean(p.offer),
    contract: Boolean(p.contract || (p.offer && !p.offer.expired)),
    plati: p.payments.length > 0 && p.contract?.status !== 'anulat',
    planificare: Boolean(p.event && p.event.status !== 'anulat'),
    echipa: p.team.length > 0,
  };
  return PORTAL_TABS.filter(([k]) => show[k]);
}

// Clientul acceptă pe pagina lui: dacă nu e încă contract, îl face (cu număr nou), altfel îl semnează pe cel existent.
export async function acceptOnPortal(token, name, today) {
  const p = await getPortal(token, { today });
  if (!p) return { error: 'Linkul nu mai e valabil.', status: 404 };
  if (p.contract) {
    if (p.contract.status === 'anulat') return { error: 'Contractul a fost anulat. Sună-ne dacă e o greșeală.', status: 409 };
    const r = await signContract(p.contract.id, name);
    if (r.error) return r;
    return { code: r.contract.code, eventId: null, lead: p.lead };
  }
  if (!p.offer || p.offer.status !== 'trimisa') return { error: 'Nu e nicio ofertă de acceptat.', status: 409 };
  if (p.offer.expired) return { error: 'Oferta a expirat. Scrie-ne și îți confirmăm prețurile.', status: 409 };
  const r = await confirmOffer(p.offer.id, { signedName: name });
  if (r.error) return r;
  return { code: r.contract.code, eventId: r.contract.eventId, lead: p.lead };
}

// Pentru redirecturile din linkurile vechi (/oferta/…, /chestionar/…).
export async function portalTokenForOffer(offerToken) {
  if (!validToken(offerToken)) return null;
  const db = await getDb();
  const r = await db.get('SELECT l.portal_token FROM offers o JOIN leads l ON l.id = o.lead_id WHERE o.token = ?', [offerToken]);
  return r?.portal_token || null;
}

export async function portalTokenForEvent(qToken) {
  if (!validToken(qToken)) return null;
  const db = await getDb();
  const r = await db.get('SELECT l.portal_token FROM events e JOIN leads l ON l.id = e.lead_id WHERE e.q_token = ?', [qToken]);
  return r?.portal_token || null;
}
