// Calendarul: zilele afișate și calculul lor. Fișier fără server: îl folosesc și pagina, și componenta din browser.
// Zilele sunt texte „2026-12-16”, socotite în UTC, ca să nu se mute cu fusul orar.

// Ca la clinică: Zi (câte o coloană pe om), Săptămână, Lună, Listă.
export const VIEWS = [
  ['zi', 'Zi', 'D'],
  ['saptamana', 'Săptămână', 'W'],
  ['luna', 'Lună', 'M'],
  ['lista', 'Listă', 'L'],
];
export const isView = (v) => VIEWS.some(([k]) => k === v);
export const isDay = (s) => /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(String(s || ''));

const toDate = (day) => new Date(`${day}T12:00:00Z`);
const toDay = (d) => d.toISOString().slice(0, 10);

export function addDays(day, n) {
  const d = toDate(day);
  d.setUTCDate(d.getUTCDate() + n);
  return toDay(d);
}
export function addMonths(day, n) {
  const d = toDate(day.slice(0, 7) + '-01');
  d.setUTCMonth(d.getUTCMonth() + n);
  return toDay(d);
}
// Luni = 0 … duminică = 6.
export const weekday = (day) => (toDate(day).getUTCDay() + 6) % 7;
export const startOfWeek = (day) => addDays(day, -weekday(day));
export const monthStart = (day) => `${day.slice(0, 7)}-01`;
export function monthEnd(day) {
  return addDays(addMonths(day, 1), -1);
}

// Zilele de pe ecran, în funcție de vedere. Luna are săptămâni întregi, ca în Google Calendar.
// Ziua și săptămâna iau și ziua dinainte: un eveniment care trece de miezul nopții se vede și a doua zi.
export function rangeFor(view, day) {
  if (view === 'zi') return { from: day, to: day };
  if (view === 'saptamana') {
    const from = startOfWeek(day);
    return { from, to: addDays(from, 6) };
  }
  if (view === 'lista') return { from: day, to: addDays(day, 89) };
  const from = startOfWeek(monthStart(day));
  const to = addDays(startOfWeek(monthEnd(day)), 6);
  return { from, to };
}

export function daysBetween(from, to) {
  const out = [];
  for (let d = from; d <= to; d = addDays(d, 1)) out.push(d);
  return out;
}

// Ce aduce serverul: zilele de pe ecran plus ziua dinainte (pentru evenimentele de după miezul nopții).
export function fetchRange(view, day) {
  const { from, to } = rangeFor(view, day);
  return { from: view === 'zi' || view === 'saptamana' ? addDays(from, -1) : from, to };
}

// Pasul pentru ‹ ›: o zi, o săptămână, o lună, o lună pentru listă.
export function step(view, day, dir) {
  if (view === 'zi') return addDays(day, dir);
  if (view === 'saptamana') return addDays(day, 7 * dir);
  if (view === 'lista') return addDays(day, 30 * dir);
  return addMonths(day, dir);
}

const fmt = (day, opts) => new Intl.DateTimeFormat('ro-RO', { timeZone: 'UTC', ...opts }).format(toDate(day));
export const fmtWeekdayShort = (day) => fmt(day, { weekday: 'short' }).replace('.', '');
export const fmtDayLong = (day) => fmt(day, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
export const fmtDayMonth = (day) => fmt(day, { day: 'numeric', month: 'long' });

// Titlul din bara de sus: „decembrie 2026”, „14 - 20 decembrie 2026”.
export function rangeLabel(view, day) {
  if (view === 'luna') return fmt(day, { month: 'long', year: 'numeric' });
  if (view === 'zi') return fmtDayLong(day);
  const { from, to } = rangeFor(view, day);
  const sameMonth = from.slice(0, 7) === to.slice(0, 7);
  const end = fmt(to, { day: 'numeric', month: 'long', year: 'numeric' });
  const start = sameMonth ? fmt(from, { day: 'numeric' }) : fmt(from, { day: 'numeric', month: sameMonth ? undefined : 'long' });
  return view === 'lista' ? `De pe ${fmtDayMonth(from)}` : `${start} - ${end}`;
}

// Culorile oamenilor, vizibile pe fundalul închis. Fiecare om își păstrează culoarea după locul lui în echipă.
// Oamenii n-au culori: în calendar culoarea spune statusul evenimentului. Toți au același gri.
export const PERSON_COLOR = '#b9b6c8';
export const NO_CREW = { slug: '__fara', name: 'Fără echipă', color: '#8d8a9e' };

// Cine e liber într-o zi: nu e la alt eveniment și nu și-a pus ziua ca liberă.
export function freeOn(busy, day, slugs) {
  const b = busy?.[day];
  if (!b) return slugs;
  return slugs.filter((s) => !b.by.includes(s) && !b.off.includes(s));
}
