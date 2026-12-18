// Ce pleacă din depozit la eveniment și ce s-a încărcat în dubă. Primește lista întreagă.
import { setGear } from '@/lib/warehouse';
import { getEvent } from '@/lib/events';
import { logActivity } from '@/lib/store';
import { json, fail, readJson, requireZone } from '@/lib/http';

export const runtime = 'nodejs';

export async function PUT(request, { params }) {
  const { id } = await params;
  const { session, response } = await requireZone(request, 'team');
  if (response) return response;
  if (!/^\d+$/.test(id)) return fail('Evenimentul nu există.', 404);
  const b = await readJson(request);
  if (!Array.isArray(b?.gear) || b.gear.length > 300) return fail('Lista e invalidă.');
  const list = [];
  for (const g of b.gear) {
    const equipmentId = Number(g?.equipmentId);
    const qty = Number.parseInt(g?.qty, 10);
    if (!Number.isInteger(equipmentId) || equipmentId < 1) return fail('Lista e invalidă.');
    if (!Number.isFinite(qty) || qty < 1 || qty > 10000) return fail('Cantitate invalidă.');
    list.push({ equipmentId, qty, loaded: Boolean(g.loaded), returned: Boolean(g.returned) });
  }
  const r = await setGear(id, list);
  if (r.error) return fail(r.error, r.status);
  if (b.log) {
    const ev = await getEvent(id);
    await logActivity({ zone: session.zone, actor: session.actorName, action: 'a schimbat încărcarea', target: ev?.title || '' });
  }
  return json({ ok: true, gear: r.gear });
}
