// Template-urile ofertei și contractului: textele pe care le schimbă boss-ul și câmpurile {așa} care se completează singure.
// Fișier fără server: editorul îl folosește și el, pentru previzualizare.

import { fmtEur } from './money.js';
import { fmtDay, plural, todayInRomania } from './dates.js';
import { paymentPlan } from './payments.js';
import { firstName, theEvent } from './wording.js';

// [câmpul, ce pune, exemplul din previzualizare]
export const CONTRACT_FIELDS = [
  ['client', 'numele clientului', 'Maria Ionescu'],
  ['telefon_client', 'telefonul lui', '0722 111 222'],
  ['email_client', 'emailul lui', 'maria@exemplu.ro'],
  ['eveniment', 'titlul evenimentului', 'Nuntă Maria și Andrei'],
  ['data', 'data evenimentului', '19 iunie 2027'],
  ['ora', 'ora de începere', '17:00'],
  ['locatia', 'locația', 'Casa Vlad, Dumbrăvița'],
  ['invitati', 'numărul de invitați', '120 de invitați'],
  ['dj', 'cine merge', 'Mihai'],
  ['servicii', 'serviciile din ofertă', 'DJ 8 ore, Sonorizare, 4 × Lumini'],
  ['total', 'totalul', fmtEur(120000)],
  ['avans', 'avansul', fmtEur(36000)],
  ['termen_avans', 'până când se plătește avansul', '20 ianuarie 2027'],
  ['rest', 'restul de plată', fmtEur(84000)],
  ['termen_rest', 'până când se plătește restul', '19 iunie 2027'],
  ['numar_contract', 'numărul contractului', 'SM-CTR-2027/001'],
  ['data_contract', 'data contractului', '13 ianuarie 2027'],
  ['firma', 'denumirea firmei', 'SOUND MASTERS EVENTS SRL'],
  ['cui', 'CUI-ul firmei', 'RO12345678'],
  ['adresa_firmei', 'adresa firmei', 'Timișoara, Str. Exemplu 1'],
  ['telefon_firma', 'telefonul firmei', '0722 123 456'],
  ['iban', 'IBAN-ul', 'RO00 BANK 0000 0000 0000 0000'],
  ['banca', 'banca', 'Banca Exemplu'],
];
export const OFFER_FIELDS = [
  ['prenume', 'prenumele clientului', 'Maria'],
  ['eveniment', 'evenimentul, cu data', 'evenimentul din 19 iunie 2027'],
  ['total', 'totalul ofertei', fmtEur(120000)],
  ['valabila', 'până când e valabilă', '30 ianuarie 2027'],
  ['link', 'linkul ofertei', 'https://…/client/…'],
  ['telefon_firma', 'telefonul firmei', '0722 123 456'],
];

export const DEFAULT_TEMPLATES = {
  offer: {
    validDays: '',
    packages: [],
    note: '',
    conditions: '',
    message: [
      'Bună, {prenume}! Aici e oferta Sound Masters pentru {eveniment}:',
      '{link}',
      'Total: {total}.',
      'Oferta e valabilă până la {valabila}.',
      'Dacă îți place, spune-ne și o confirmăm noi. Pentru întrebări, scrie-ne aici.',
    ].join('\n'),
  },
  // Doar ce știe aplicația. Clauzele juridice (anulare, forță majoră, daune) le adaugă firma, cu avocatul ei.
  contract: {
    clauses: [
      { title: 'Părțile', text: '{firma}, CUI {cui}, cu sediul în {adresa_firmei}, telefon {telefon_firma}, în calitate de prestator, și {client}, telefon {telefon_client}, în calitate de beneficiar.' },
      { title: 'Obiectul contractului', text: 'Prestatorul asigură la {eveniment}, din {data}, de la ora {ora}, la {locatia}, serviciile: {servicii}.' },
      { title: 'Prețul și plata', text: 'Prețul total este {total}. Avansul de {avans} se plătește până la {termen_avans}, iar restul de {rest} până la {termen_rest}, în contul {iban}, deschis la {banca}.' },
      { title: 'Rezervarea datei', text: 'Data de {data} este rezervată după încasarea avansului.' },
    ],
  },
};

const FIELD = /\{([a-z_]+)\}/gi;

// Câmpurile scrise greșit, ca să nu ajungă la client „{clinet}”.
export function unknownFields(text, fields) {
  const known = new Set(fields.map(([k]) => k));
  return [...new Set([...String(text).matchAll(FIELD)].map((m) => m[1]).filter((k) => !known.has(k)))];
}

// Ce câmpuri folosite n-au valoare.
export function emptyFields(text, values) {
  return [...new Set([...String(text).matchAll(FIELD)].map((m) => m[1]).filter((k) => !values[k]))];
}

// Contract: un câmp gol rămâne ca linie de completat de mână.
export const fill = (text, values, blank = '__________') => String(text).replace(FIELD, (_, k) => values[k] || blank);

// Mesaj: rândul care are un câmp gol dispare cu totul („Oferta e valabilă până la …”, când n-are termen). Prenumele poate lipsi.
export function fillMessage(text, values) {
  return String(text)
    .split('\n')
    .filter((line) => emptyFields(line, values).every((k) => k === 'prenume'))
    .map((line) => (values.prenume ? line : line.replace(/,? \{prenume\}/, '')).replace(FIELD, (_, k) => values[k] || ''))
    .join('\n');
}

export const exampleValues = (fields) => Object.fromEntries(fields.map(([k, , ex]) => [k, ex]));

export function offerValues({ client, totals, validUntil, link = '', phone = '' }) {
  return {
    prenume: firstName(client.name),
    eveniment: theEvent(client.date),
    total: fmtEur(totals.total),
    valabila: validUntil ? fmtDay(validUntil) : '',
    link,
    telefon_firma: phone,
  };
}

// Valorile contractului, din ofertă, eveniment și datele firmei. `contract` poate lipsi: atunci e doar verificarea dinainte.
export function contractValues({ company, settings, event, lead, offer, contract, names = {} }) {
  const total = contract?.total ?? offer?.total ?? 0;
  const advance = contract?.advance ?? offer?.advance ?? 0;
  const made = contract?.createdAt || new Date().toISOString();
  const plan = paymentPlan({ total, advance, createdAt: made }, event?.date || '', settings);
  const due = Object.fromEntries(plan.map((x) => [x.key, x.due ? fmtDay(x.due) : '']));
  const crew = event?.crew?.length ? event.crew : [contract?.dj || offer?.dj].filter(Boolean);
  const guests = event?.guests ?? lead?.guests;
  return {
    client: event?.clientName || lead?.name || '',
    telefon_client: event?.clientPhone || lead?.phone || '',
    email_client: event?.clientEmail || lead?.email || '',
    eveniment: event?.title || lead?.type || '',
    data: event?.date ? fmtDay(event.date) : '',
    ora: event?.startTime || '',
    locatia: [event?.location, event?.address].filter(Boolean).join(', '),
    invitati: guests ? plural(guests, 'invitat', 'invitați') : '',
    dj: crew.map((s) => names[s] || s).join(', '),
    servicii: (offer?.items || []).map((i) => (Number(i.qty) > 1 ? `${i.qty} × ${i.name}` : i.name)).join(', '),
    total: total ? fmtEur(total) : '',
    avans: fmtEur(advance),
    termen_avans: due.avans || '',
    rest: fmtEur(total - advance),
    termen_rest: due.rest || '',
    numar_contract: contract?.code || '',
    data_contract: fmtDay(todayInRomania(new Date(made))),
    firma: company.legalName || company.name,
    cui: company.cui,
    adresa_firmei: company.address,
    telefon_firma: company.officePhone,
    iban: settings.iban,
    banca: settings.bank,
  };
}

// Clauzele unui contract, așa cum stau în bază: o listă, sau textul simplu de la contractele mai vechi.
export function readClauses(raw) {
  if (Array.isArray(raw)) return raw;
  const s = String(raw || '').trim();
  if (!s) return [];
  if (s.startsWith('[')) {
    try {
      return JSON.parse(s).map((c) => ({ title: String(c.title || ''), text: String(c.text || '') }));
    } catch {
      // Un text care începe cu „[”: rămâne text.
    }
  }
  return [{ title: '', text: s }];
}
export const fillClauses = (clauses, values) => clauses.map((c) => ({ title: fill(c.title, values), text: fill(c.text, values) }));
