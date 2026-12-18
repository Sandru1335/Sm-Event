import { CATEGORY_LABEL, toCents } from '@/lib/money';

// Validează un pachet trimis din formular. `full` = toate câmpurile sunt obligatorii (pachet nou).
export function cleanPackage(b, full = false) {
  if (!b) return { error: 'Date invalide.' };
  const p = {};
  if (full || 'category' in b) {
    if (!CATEGORY_LABEL[b.category]) return { error: 'Alege categoria.' };
    p.category = b.category;
  }
  if (full || 'name' in b) {
    p.name = String(b.name ?? '').trim().slice(0, 80);
    if (!p.name) return { error: 'Pachetul are nevoie de un nume.' };
  }
  if ('description' in b) p.description = String(b.description ?? '').trim().slice(0, 300);
  if (full || 'price' in b) {
    p.price = toCents(b.price);
    if (p.price === null) return { error: 'Preț invalid.' };
  }
  if ('active' in b) p.active = Boolean(b.active);
  return p;
}
