// Adăugarea și ștergerea unui eveniment, la fel pentru boss și pentru echipă (fiecare din zona lui, cu parola lui).
import { createEvent, deleteEvent, getEvent } from './events.js';
import { cleanEvent } from './eventInput.js';
import { queueSync, removeFromCalendar } from './google.js';
import { getMembers, logActivity } from './store.js';
import { json, fail, readJson, requireZone } from './http.js';

export async function createEventRequest(request, zone) {
  const { session, response } = await requireZone(request, zone);
  if (response) return response;
  const { fields, error, field } = cleanEvent(await readJson(request), await getMembers({ withRemoved: true }));
  if (error) return json({ error, field }, 400);
  if (!fields.title) return json({ error: 'Scrie un titlu: ce eveniment e și al cui.', field: 'title' }, 400);
  if (!fields.date) return json({ error: 'Alege data evenimentului.', field: 'date' }, 400);
  if (fields.status === 'anulat') delete fields.status;
  const { id, leadId } = await createEvent(fields);
  queueSync(id);
  await logActivity({ zone, actor: session.actorName, action: 'a adăugat un eveniment', target: fields.title, detail: fields.date });
  return json({ ok: true, id, leadId });
}

export async function deleteEventRequest(request, params, zone) {
  const { id } = await params;
  const { session, response } = await requireZone(request, zone);
  if (response) return response;
  if (!/^\d+$/.test(id)) return fail('Evenimentul nu există.', 404);
  const ev = await getEvent(id);
  if (ev && !ev.contractId) await removeFromCalendar(id).catch((e) => console.error('[google]', e.message));
  const r = await deleteEvent(id);
  if (r.error) return fail(r.error, r.status);
  await logActivity({ zone, actor: session.actorName, action: 'a șters un eveniment', target: r.title, detail: ev?.date || '' });
  return json({ ok: true });
}
