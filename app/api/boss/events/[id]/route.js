// Detaliile evenimentului: data, orele, locul, cine merge, instrucțiunile. Doar boss-ul le schimbă.
import { updateEvent, EVENT_STATUS_LABEL } from '@/lib/events';
import { queueSync } from '@/lib/google';
import { getMembers, logActivity } from '@/lib/store';
import { json, fail, readJson, requireZone } from '@/lib/http';
import { cleanEvent } from '../clean';

export const runtime = 'nodejs';

export async function PATCH(request, { params }) {
  const { id } = await params;
  const { session, response } = await requireZone(request, 'boss');
  if (response) return response;
  if (!/^\d+$/.test(id)) return fail('Evenimentul nu există.', 404);
  const { fields, error } = cleanEvent(await readJson(request), await getMembers({ withRemoved: true }), { partial: true });
  if (error) return fail(error);
  const r = await updateEvent(id, fields);
  if (r.error) return fail(r.error, r.status);
  queueSync(r.event.id);
  const what = fields.status ? `a trecut evenimentul la „${EVENT_STATUS_LABEL[fields.status].toLowerCase()}”` : 'a schimbat detaliile evenimentului';
  await logActivity({ zone: 'boss', actor: session.actorName, action: what, target: r.event.title });
  return json({ ok: true, event: r.event });
}
