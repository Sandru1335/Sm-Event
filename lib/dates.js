// Ziua de azi în România, ca text 2026-11-23 (merge și pe server, și în browser).
export function todayInRomania(d = new Date()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Bucharest' }).format(d);
}

// „1 zi”, „5 zile”, „40 de zile”: de la 20 în sus se pune „de” (mai puțin la 101-119, 201-219…).
export const plural = (n, one, many) => (n === 1 ? `1 ${one}` : `${n} ${n >= 20 && (n % 100 === 0 || n % 100 >= 20) ? 'de ' : ''}${many}`);

const pad = (n) => String(n).padStart(2, '0');

export const fmtDay = (d) => {
  if (!d) return 'fără dată';
  const [y, m, day] = d.split('-').map(Number);
  return new Intl.DateTimeFormat('ro-RO', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(Date.UTC(y, m - 1, day)));
};

export const fmtWhen = (iso) =>
  new Intl.DateTimeFormat('ro-RO', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Bucharest' }).format(new Date(iso));

export const fmtMonth = (ym) => {
  const [y, m] = ym.split('-').map(Number);
  return new Intl.DateTimeFormat('ro-RO', { month: 'short', timeZone: 'UTC' }).format(new Date(Date.UTC(y, m - 1, 1))).replace('.', '');
};

// Ultimele 12 luni, de la cea mai veche la luna curentă: ['2025-12', …, '2026-11'].
export function lastMonths(today, n = 12) {
  const [y, m] = today.split('-').map(Number);
  return Array.from({ length: n }, (_, i) => {
    const d = new Date(Date.UTC(y, m - 1 - (n - 1 - i), 1));
    return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}`;
  });
}

// ── Calendarul echipei ──
export const isMonth = (s) => /^\d{4}-(0[1-9]|1[0-2])$/.test(String(s || ''));

// „sâm., 12 dec.”
export const fmtDayShort = (d) => {
  if (!d) return 'fără dată';
  const [y, m, day] = d.split('-').map(Number);
  return new Intl.DateTimeFormat('ro-RO', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' }).format(new Date(Date.UTC(y, m - 1, day)));
};

// „sâmbătă, 12 decembrie 2026”
export const fmtDayLong = (d) => {
  if (!d) return 'fără dată';
  const [y, m, day] = d.split('-').map(Number);
  return new Intl.DateTimeFormat('ro-RO', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(Date.UTC(y, m - 1, day)));
};

// „azi”, „mâine”, „peste 5 zile”, „acum 2 zile”.
export function relativeDay(days) {
  if (days === null || days === undefined) return '';
  if (days === 0) return 'azi';
  if (days === 1) return 'mâine';
  if (days > 1) return `peste ${plural(days, 'zi', 'zile')}`;
  if (days === -1) return 'ieri';
  return `acum ${plural(-days, 'zi', 'zile')}`;
}

// Zile rămase până la o dată (0 = azi).
export function daysUntil(day, today) {
  if (!day) return null;
  const a = Date.UTC(...today.split('-').map((v, i) => Number(v) - (i === 1 ? 1 : 0)));
  const b = Date.UTC(...day.split('-').map((v, i) => Number(v) - (i === 1 ? 1 : 0)));
  return Math.round((b - a) / 86400e3);
}
