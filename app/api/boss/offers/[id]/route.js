// Salvează oferta: liniile, reducerea, avansul cerut, DJ-ul cu onorariul lui (intern), nota și valabilitatea.
import { saveOffer } from '@/lib/sales';
import { getMember } from '@/lib/store';
import { CATEGORY_LABEL, toCents } from '@/lib/money';
import { json, fail, readJson, requireZone } from '@/lib/http';

export const runtime = 'nodejs';

export async function PATCH(request, { params }) {
  const { id } = await params;
  const { response } = await requireZone(request, 'boss');
  if (response) return response;
  if (!/^\d+$/.test(id)) return fail('Oferta nu există.', 404);
  const b = await readJson(request);
  if (!b || !Array.isArray(b.items)) return fail('Date invalide.');
  if (b.items.length > 60) return fail('Prea multe linii.');

  const items = [];
  for (const it of b.items) {
    const name = String(it?.name ?? '').trim().slice(0, 80);
    if (!name) return fail('Fiecare linie are nevoie de un nume.');
    const qty = Number.parseInt(it.qty, 10);
    if (!Number.isFinite(qty) || qty < 1 || qty > 999) return fail(`Cantitate invalidă la „${name}”.`);
    const unitPrice = toCents(it.unitPrice);
    if (unitPrice === null) return fail(`Preț invalid la „${name}”.`);
    items.push({
      packageId: Number.isInteger(it.packageId) ? it.packageId : null,
      category: CATEGORY_LABEL[it.category] ? it.category : 'altele',
      name,
      description: String(it.description ?? '').trim().slice(0, 300),
      qty,
      unitPrice,
    });
  }
  const discount = toCents(b.discount);
  const djFee = toCents(b.djFee);
  if (discount === null) return fail('Reducere invalidă.');
  if (djFee === null) return fail('Onorariu invalid.');
  const advance = toCents(b.advance);
  if (advance === null) return fail('Avans invalid.');
  const total = Math.max(0, items.reduce((sum, it) => sum + it.qty * it.unitPrice, 0) - discount);
  if (advance > total) return fail('Avansul e mai mare decât totalul.');
  let dj = '';
  if (b.dj) {
    const m = await getMember(b.dj);
    if (m?.role !== 'dj') return fail('DJ necunoscut.');
    dj = m.slug;
  }
  const validUntil = /^\d{4}-\d{2}-\d{2}$/.test(b.validUntil || '') ? b.validUntil : '';

  const r = await saveOffer(id, { items, discount, advance, djFee, dj, validUntil, clientNote: String(b.clientNote ?? '').trim().slice(0, 1000) });
  if (r.error) return fail(r.error, r.status);
  return json({ ok: true, offer: r.offer });
}
