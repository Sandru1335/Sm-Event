// Echipament nou în depozit. Îl poate adăuga oricine din echipă.
import { createEquipment } from '@/lib/warehouse';
import { logActivity } from '@/lib/store';
import { json, fail, readJson, requireZone } from '@/lib/http';
import { cleanEquipment } from './clean';

export const runtime = 'nodejs';

export async function POST(request) {
  const { session, response } = await requireZone(request, 'any');
  if (response) return response;
  const { fields, error } = cleanEquipment(await readJson(request));
  if (error) return fail(error);
  const id = await createEquipment(fields);
  await logActivity({ zone: session.zone, actor: session.actorName, action: 'a adăugat în depozit', target: fields.name, detail: `${fields.qty} buc.` });
  return json({ ok: true, id });
}
