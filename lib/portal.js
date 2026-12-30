// Pagina clientului (/client/…): un singur link, pe care clientul îl primește pe WhatsApp.
// Vede oferta (o confirmăm noi, nu el), vede ce are de plătit, completează planificarea serii și își cunoaște echipa.
// Nu are cont și nici parolă: linkul e secretul, ca la linkurile de dinainte.

import { getDb, now } from './db.js';
import { toLead, getMembers, publicMember } from './store.js';
import { getOffer, getContract, contractClauses } from './sales.js';
import { toEvent, publicEvent, questionnaireOpen } from './events.js';
import { paymentPlan } from './payments.js';
import { brand } from './content.js';

export const PORTAL_TABS = [
  ['oferta', 'Oferta'],
  ['contract', 'Contract'],
  ['plati', 'Plăți'],
  ['planificare', 'Planificare'],
  ['echipa', 'Echipa'],
];

// Datele firmei și plățile, din Setări, la Firma.
export const PORTAL_DEFAULTS = {
  beneficiary: '', // denumirea legală
  cui: '',
  address: '',
  phone: '',
  email: '',
  instagram: '',
  facebook: '',
  tiktok: '',
  iban: '',
  bank: '',
  advanceDays: 7,
  balanceDays: 0,
  officePhone: '',
  terms: '', // textul de dinainte de template-uri; îl folosește doar lib/templateStore.js
};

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
    [JSON.stringify({ ...(await getPortalSettings()), ...s }), now()]
  );
}

// Firma, cum apare pe site, pe pagina clientului, pe contract și în emailuri. Ce nu e completat nu apare.
export async function getCompany() {
  const s = await getPortalSettings();
  return {
    name: brand.name,
    city: brand.city,
    legalName: s.beneficiary,
    cui: s.cui,
    address: s.address,
    phone: s.phone,
    officePhone: s.officePhone || s.phone, // cel din mesaje și contracte: al biroului, dacă e altul
    email: s.email || brand.email,
    socials: [
      ['Instagram', s.instagram],
      ['Facebook', s.facebook],
      ['TikTok', s.tiktok],
    ]
      .filter(([, href]) => href)
      .map(([label, href]) => ({ label, href })),
  };
}

const validToken = (t) => /^[A-Za-z0-9_-]{20,64}$/.test(String(t || ''));

// Ce mai e de încasat din toate contractele: avansurile și resturile, după termen. Doar pentru boss.
export async function receivables(today) {
  const db = await getDb();
  const [rows, settings] = await Promise.all([
    db.all("SELECT c.*, e.id AS event_id, e.title, e.event_date AS day FROM contracts c JOIN events e ON e.contract_id = c.id WHERE c.status <> 'anulat' AND (c.advance_paid = 0 OR c.balance_paid = 0)"),
    getPortalSettings(),
  ]);
  const list = rows.flatMap((r) =>
    paymentPlan({ total: Number(r.total), advance: Number(r.advance), advancePaid: Boolean(Number(r.advance_paid)), balancePaid: Boolean(Number(r.balance_paid)), createdAt: r.created_at }, r.day || '', settings)
      .filter((x) => !x.paid)
      .map((x) => ({ key: x.key, the: x.the, amount: x.amount, due: x.due, late: Boolean(x.due && x.due < today), eventId: Number(r.event_id), title: r.title })),
  );
  list.sort((a, b) => (a.due || '9').localeCompare(b.due || '9'));
  return { list, total: list.reduce((s, x) => s + x.amount, 0) };
}

// Clientul și-a deschis pagina: ținem minte când, ca să știm dacă a văzut oferta. Roboții care fac previzualizarea
// linkului în WhatsApp sau Facebook nu se pun, iar panoul (boss, echipa) nu ajunge aici.
const ROBOT = /bot|crawl|spider|preview|facebookexternalhit|whatsapp|telegram|slack|discord|curl|wget|python|headless/i;
export async function markSeen(leadId, userAgent = '', nowMs = Date.now()) {
  if (!userAgent || ROBOT.test(userAgent)) return false;
  const db = await getDb();
  const { changes } = await db.run('UPDATE leads SET portal_seen_at = ? WHERE id = ? AND (portal_seen_at IS NULL OR portal_seen_at < ?)', [
    new Date(nowMs).toISOString(),
    Number(leadId),
    new Date(nowMs - 5 * 60e3).toISOString(),
  ]);
  return changes > 0;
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
  let clauses = [];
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
    clauses = await contractClauses(c);
  }

  // Clientul vede evenimentul (planificarea, echipa) abia după ce e confirmat.
  const event = eventRow && ['confirmat', 'terminat'].includes(eventRow.state) ? toEvent(eventRow) : null;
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
    pay: { beneficiary: settings.beneficiary || brand.name, iban: settings.iban, bank: settings.bank },
    clauses,
    team,
  };
}

// Ce file are pagina acum. Oferta apare cu oferta trimisă, contractul și plățile după ce o confirmăm;
// planificarea cu evenimentul; echipa când știm cine vine.
export function portalTabs(p) {
  const show = {
    oferta: Boolean(p.offer),
    contract: Boolean(p.contract),
    plati: p.payments.length > 0 && p.contract?.status !== 'anulat',
    planificare: Boolean(p.event && p.event.status !== 'anulat'),
    echipa: p.team.length > 0,
  };
  return PORTAL_TABS.filter(([k]) => show[k]);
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
