// Planul serii: momentele în ordine (cu ora, dacă o știe clientul), ce vrea la fiecare și piesele lui,
// plus ce să nu cântăm și ce se ascultă la ei. Fișier fără server: îl folosesc și formularele din browser.

export const MAX_MOMENTS = 30;
export const MAX_LIMIT = 20;
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

// Momentele de pornire, pe fel de eveniment. Boss-ul le schimbă din Setări → Seara.
// Tipul evenimentului se scrie liber; șablonul se alege după cuvintele din el.
export const DEFAULT_TEMPLATES = {
  Nunți: [
    { name: 'Sosirea invitaților', limit: 5 },
    { name: 'Intrarea mirilor', limit: 1 },
    { name: 'Primul dans', limit: 1 },
    { name: 'Dansul cu părinții', limit: 2 },
    { name: 'Tortul', limit: 1 },
    { name: 'Aruncarea buchetului', limit: 1 },
    { name: 'Ring', limit: 10 },
  ],
  Baluri: [
    { name: 'Intrarea', limit: 1 },
    { name: 'Valsul', limit: 1 },
    { name: 'Ring', limit: 10 },
  ],
  'Petreceri private': [
    { name: 'Sosirea invitaților', limit: 5 },
    { name: 'Intrarea sărbătoritului', limit: 1 },
    { name: 'Tortul', limit: 1 },
    { name: 'Ring', limit: 10 },
  ],
  Corporate: [
    { name: 'Primirea invitaților', limit: 5 },
    { name: 'Discursuri', limit: 2 },
    { name: 'Ring', limit: 10 },
  ],
  Altele: [
    { name: 'Sosirea invitaților', limit: 5 },
    { name: 'Ring', limit: 10 },
  ],
};
export const DEFAULT_PREP = ['Prelungitoare', 'Bandă adezivă', 'Lanterne', 'Cabluri de rezervă', 'Baterii pentru microfoane', 'Laptop și încărcător'];
export const DEFAULT_LOCK_DAYS = 7;

let seq = 0;
export const newMomentId = () => `m${Date.now().toString(36)}${(seq++).toString(36)}`;

export const TEMPLATE_TYPES = Object.keys(DEFAULT_TEMPLATES);

// Șablonul potrivit textului scris la eveniment: „Nunta Ana și Mihai” găsește Nunți, „Bal de absolvire” găsește Baluri.
const words = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length >= 3);
const stem = (w) => w.slice(0, 4);
export function templateFor(templates, type) {
  if (templates[type]) return templates[type];
  const asked = words(type).map(stem);
  const key = Object.keys(templates).find((k) => k !== 'Altele' && asked.some((a) => { const b = stem(words(k)[0] || ''); return b && (b.startsWith(a) || a.startsWith(b)); }));
  return (key && templates[key]) || templates.Altele || DEFAULT_TEMPLATES.Altele;
}

// Planul gol, din șablonul tipului de eveniment.
export function planFromTemplate(templates, type) {
  const list = templateFor(templates, type);
  return { moments: list.map((t) => ({ id: newMomentId(), name: t.name, time: '', wish: '', songs: [], limit: t.limit })), noPlay: [], styles: '' };
}

export const isEmptyPlan = (p) => !p || !Array.isArray(p.moments) || p.moments.length === 0;

const str = (v, max) => String(v ?? '').trim().slice(0, max);
const clampLimit = (n) => Math.min(MAX_LIMIT, Math.max(1, Number.parseInt(n, 10) || 3));
const lines = (list, max, count) =>
  (Array.isArray(list) ? list : String(list ?? '').split('\n'))
    .map((s) => str(s, max))
    .filter(Boolean)
    .slice(0, count);

// Păstrează doar ce trebuie, tăiat la lungimea maximă. Piesele peste limita momentului nu intră.
export function cleanPlan(input) {
  if (!input || typeof input !== 'object' || !Array.isArray(input.moments)) return null;
  const seen = new Set();
  const moments = [];
  for (const m of input.moments.slice(0, MAX_MOMENTS)) {
    const name = str(m?.name, 60);
    if (!name) continue;
    let id = str(m.id, 30).replace(/[^\w-]/g, '') || newMomentId();
    if (seen.has(id)) id = newMomentId();
    seen.add(id);
    const limit = clampLimit(m.limit);
    const time = str(m.time, 5);
    moments.push({ id, name, time: TIME.test(time) ? time : '', wish: str(m.wish, 500), songs: lines(m.songs, 200, limit), limit });
  }
  return { moments, noPlay: lines(input.noPlay, 200, 30), styles: str(input.styles, 1000) };
}

// Câte momente au ceva completat (oră, dorință sau piese).
export const filledMoments = (p) => (p?.moments || []).filter((m) => m.time || m.wish || m.songs.length).length;

// Șabloanele din Setări: { tip: [{ name, limit }] }.
export function cleanTemplates(input) {
  const out = {};
  for (const t of TEMPLATE_TYPES) {
    if (!Array.isArray(input?.[t])) continue; // tipurile netrimise rămân cu momentele de la început
    const list = input[t];
    out[t] = list
      .map((m) => ({ name: str(m?.name, 60), limit: clampLimit(m?.limit) }))
      .filter((m) => m.name)
      .slice(0, MAX_MOMENTS);
  }
  return out;
}

// Un link de Spotify sau YouTube se arată ca link; restul ca text.
export const isLink = (s) => /^https:\/\/(open\.spotify\.com|(www\.|m\.|music\.)?youtube\.com|youtu\.be)\//.test(s);

// Planul se blochează pentru client cu câteva zile înainte. După aceea doar echipa îl mai schimbă.
export function planLocked(date, today, lockDays) {
  if (!date) return false;
  const days = Math.round((Date.parse(date) - Date.parse(today)) / 864e5);
  return days < lockDays;
}
