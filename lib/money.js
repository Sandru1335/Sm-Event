// Sumele se țin în eurocenți (1 € = 100). Merge și pe server, și în browser.

export const CURRENCY = 'EUR';

// Avansul e mereu 30% din total, rotunjit la euro. Nu se schimbă din ofertă.
export const ADVANCE_PERCENT = 30;
export const advanceFor = (total) => Math.round((Math.max(0, Number(total) || 0) * ADVANCE_PERCENT) / 100 / 100) * 100;

export function fmtEur(cents) {
  const v = Number(cents || 0) / 100;
  return new Intl.NumberFormat('ro-RO', {
    style: 'currency',
    currency: CURRENCY,
    currencyDisplay: 'narrowSymbol',
    minimumFractionDigits: Number.isInteger(v) ? 0 : 2,
    maximumFractionDigits: 2,
  })
    .format(v)
    .replace('-', '−'); // minusul adevărat, cât o cifră
}

// Din câmpul de formular (euro, ex. „1500” sau „1500,5”) în eurocenți. null = invalid.
export function toCents(value) {
  if (value === '' || value === null || value === undefined) return 0;
  const n = typeof value === 'number' ? value : Number(String(value).trim().replace(/\s/g, '').replace(',', '.'));
  if (!Number.isFinite(n) || n < 0 || n > 10_000_000) return null;
  return Math.round(n * 100);
}

export const toEuro = (cents) => (Number(cents || 0) / 100).toString();

export const CATEGORIES = [
  ['dj', 'DJ'],
  ['sunet', 'Sunet'],
  ['lumini', 'Lumini'],
  ['efecte', 'Efecte'],
  ['altele', 'Altele'],
];
export const CATEGORY_LABEL = Object.fromEntries(CATEGORIES);

export function offerTotals(items, discount = 0) {
  const subtotal = items.reduce((sum, it) => sum + Number(it.qty || 0) * Number(it.unitPrice || 0), 0);
  const d = Math.min(Number(discount || 0), subtotal);
  return { subtotal, discount: d, total: subtotal - d };
}
