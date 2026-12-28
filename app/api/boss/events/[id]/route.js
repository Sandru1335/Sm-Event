// Detaliile evenimentului: data, orele, locul, cine merge, statusul, instrucțiunile. Le schimbă boss-ul. Ștergerea e la fel ca la echipă.
import { updateEvent, EVENT_STATUS_LABEL } from '@/lib/events';
import { queueSync } from '@/lib/google';
import { getMembers, logActivity } from '@/lib/store';
import { json, fail, readJson, requireZone } from '@/lib/http';
import { cleanEvent } from '@/lib/eventInput';
import { deleteEventRequest } from '@/lib/eventActions';

export const runtime = 'nodejs';

export async function PATCH(request, { params }) {
  const { id } = await params;
  const { session, response } = await requireZone(request, 'boss');
  if (response) return response;
  if (!/^\d+$/.test(id)) return fail('Evenimentul nu există.', 404);
  const { fields, error, field } = cleanEvent(await readJson(request), await getMembers({ withRemoved: true }), { partial: true });
  if (error) return json({ error, field }, 400);
  const r = await updateEvent(id, fields);
  if (r.error) return fail(r.error, r.status);
  queueSync(r.event.id);
  const what = fields.status ? `a trecut evenimentul la „${EVENT_STATUS_LABEL[fields.status].toLowerCase()}”` : 'a schimbat detaliile evenimentului';
  await logActivity({ zone: 'boss', actor: session.actorName, action: what, target: r.event.title });
  return json({ ok: true, event: r.event });
}

export const DELETE = (request, ctx) => deleteEventRequest(request, ctx.params, 'boss');
