// Schimbă un echipament: nume, cantitate, unde stă, scos din folosință.
import { updateEquipment } from '@/lib/warehouse';
import { logActivity } from '@/lib/store';
import { json, fail, readJson, requireZone } from '@/lib/http';
import { cleanEquipment } from '../clean';

export const runtime = 'nodejs';

export async function PATCH(request, { params }) {
  const { id } = await params;
  const { session, response } = await requireZone(request, 'any');
  if (response) return response;
  if (!/^\d+$/.test(id)) return fail('Echipamentul nu există.', 404);
  const { fields, error } = cleanEquipment(await readJson(request), { partial: true });
  if (error) return fail(error);
  const r = await updateEquipment(id, fields);
  if (r.error) return fail(r.error, r.status);
  await logActivity({ zone: session.zone, actor: session.actorName, action: 'a schimbat în depozit', target: r.item.name });
  const { purchasePrice, purchaseDate, ...item } = r.item;
  return json({ ok: true, item });
}
