// Verifică un echipament venit din formularul echipei. Prețul de achiziție nu trece pe aici: îl pune boss-ul din Setări.
import { GEAR_CATEGORY_LABEL } from '@/lib/warehouse';

const text = (v, max) => String(v ?? '').trim().slice(0, max);

export function cleanEquipment(b, { partial = false } = {}) {
  if (!b || typeof b !== 'object') return { error: 'Date invalide.' };
  const f = {};
  const has = (k) => (partial ? k in b : true);
  if (has('name')) {
    f.name = text(b.name, 120);
    if (!f.name) return { error: 'Echipamentul are nevoie de un nume.' };
  }
  if (has('category')) {
    f.category = b.category || 'altele';
    if (!GEAR_CATEGORY_LABEL[f.category]) return { error: 'Categorie necunoscută.' };
  }
  if (has('qty')) {
    const n = Number.parseInt(b.qty ?? 1, 10);
    if (!Number.isFinite(n) || n < 0 || n > 10000) return { error: 'Cantitate invalidă.' };
    f.qty = n;
  }
  for (const [k, max] of [['serial', 120], ['location', 120], ['notes', 2000]]) if (has(k)) f[k] = text(b[k], max);
  if (partial && 'active' in b) f.active = Boolean(b.active);
  return { fields: f };
}
