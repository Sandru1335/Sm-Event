// Calendarul: zilele afișate și calculul lor. Fișier fără server: îl folosesc și pagina, și componenta din browser.
// Zilele sunt texte „2026-12-16”, socotite în UTC, ca să nu se mute cu fusul orar.

// Zi (câte o coloană pe om), Săptămână, Lună, Listă (anul întreg, în ordine).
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
export function rangeFor(view, day) {
  if (view === 'zi') return { from: day, to: day };
  if (view === 'lista') return { from: `${day.slice(0, 4)}-01-01`, to: `${day.slice(0, 4)}-12-31` };
  if (view === 'saptamana') {
    const from = startOfWeek(day);
    return { from, to: addDays(from, 6) };
  }
  const from = startOfWeek(monthStart(day));
  const to = addDays(startOfWeek(monthEnd(day)), 6);
  return { from, to };
}

export function daysBetween(from, to) {
  const out = [];
  for (let d = from; d <= to; d = addDays(d, 1)) out.push(d);
  return out;
}

// Pasul pentru înapoi / înainte: o zi, o săptămână, o lună, un an.
export function step(view, day, dir) {
  if (view === 'zi') return addDays(day, dir);
  if (view === 'saptamana') return addDays(day, 7 * dir);
  if (view === 'lista') return addMonths(day, 12 * dir);
  return addMonths(day, dir);
}

const fmt = (day, opts) => new Intl.DateTimeFormat('ro-RO', { timeZone: 'UTC', ...opts }).format(toDate(day));
export const fmtDayLong = (day) => fmt(day, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
// Titlul din bara de sus: „decembrie 2026”, „14 - 20 decembrie 2026”.
export function rangeLabel(view, day) {
  if (view === 'luna') return fmt(day, { month: 'long', year: 'numeric' });
  if (view === 'lista') return day.slice(0, 4);
  if (view === 'zi') return fmtDayLong(day);
  const { from, to } = rangeFor(view, day);
  const sameMonth = from.slice(0, 7) === to.slice(0, 7);
  const end = fmt(to, { day: 'numeric', month: 'long', year: 'numeric' });
  const start = sameMonth ? fmt(from, { day: 'numeric' }) : fmt(from, { day: 'numeric', month: sameMonth ? undefined : 'long' });
  return `${start} - ${end}`;
}

// Oamenii n-au culori: în calendar culoarea spune statusul evenimentului. Toți au același gri.
export const PERSON_COLOR = '#5e6b6e';
export const NO_CREW = { slug: '__fara', name: 'Fără echipă', color: '#7b8587' };
