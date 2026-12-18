// Prețul de achiziție al unui echipament, pentru amortizare. Doar boss-ul.
import { updateEquipment } from '@/lib/warehouse';
import { toCents } from '@/lib/money';
import { json, fail, readJson, requireZone } from '@/lib/http';

export const runtime = 'nodejs';

export async function PATCH(request, { params }) {
  const { id } = await params;
  const { response } = await requireZone(request, 'boss');
  if (response) return response;
  if (!/^\d+$/.test(id)) return fail('Echipamentul nu există.', 404);
  const c = toCents((await readJson(request))?.purchasePrice);
  if (c === null) return fail('Preț invalid.');
  const r = await updateEquipment(id, { purchasePrice: c });
  if (r.error) return fail(r.error, r.status);
  return json({ ok: true, purchasePrice: r.item.purchasePrice });
}
