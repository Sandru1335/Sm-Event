// Ce se întâmplă cu un eveniment, la fel pentru boss și pentru echipă: adăugare, schimbare, ștergere.
import { createEvent, updateEvent, deleteEvent, getEvent, EVENT_STATUS_LABEL } from './events.js';
import { cleanEvent } from './eventInput.js';
import { openOfferFor, confirmOffer } from './sales.js';
import { queueSync, removeFromCalendar } from './google.js';
import { getMembers, logActivity } from './store.js';
import { json, fail, readJson, requireZone } from './http.js';

export async function createEventRequest(request) {
  const { session, response } = await requireZone(request, 'any');
  if (response) return response;
  const { fields, error, field } = cleanEvent(await readJson(request), await getMembers({ withRemoved: true }));
  if (error) return json({ error, field }, 400);
  if (!fields.title) return json({ error: 'Scrie un titlu: ce eveniment e și al cui.', field: 'title' }, 400);
  if (fields.status === 'anulat') delete fields.status;
  const { id } = await createEvent(fields);
  queueSync(id);
  await logActivity({ zone: session.zone, actor: session.actorName, action: 'a adăugat un eveniment', target: fields.title, detail: fields.date });
  return json({ ok: true, id });
}

// „Confirmat” e singurul drum spre contract: dacă evenimentul are o ofertă salvată, cu preț, și încă n-are contract,
// oferta devine contract (număr nou, avans 30%). Întoarce și codul contractului, ca să-l arate butonul de status.
export async function updateEventRequest(request, params) {
  const { id } = await params;
  const { session, response } = await requireZone(request, 'any');
  if (response) return response;
  if (!/^\d+$/.test(id)) return fail('Evenimentul nu există.', 404);
  const { fields, error, field } = cleanEvent(await readJson(request), await getMembers({ withRemoved: true }), { partial: true });
  if (error) return json({ error, field }, 400);

  let contract = null;
  if (fields.status === 'confirmat') {
    const offer = await openOfferFor(id);
    if (offer) {
      const c = await confirmOffer(offer.id);
      if (c.error) return fail(c.error, c.status);
      contract = c.contract.code;
    }
  }
  const r = await updateEvent(id, fields);
  if (r.error) return fail(r.error, r.status);
  queueSync(r.event.id);
  const what = contract
    ? `a confirmat evenimentul, contractul ${contract}`
    : fields.status
      ? `a trecut evenimentul la „${EVENT_STATUS_LABEL[fields.status].toLowerCase()}”`
      : 'a schimbat detaliile evenimentului';
  await logActivity({ zone: session.zone, actor: session.actorName, action: what, target: r.event.title });
  return json({ ok: true, event: r.event, contract });
}

export async function deleteEventRequest(request, params) {
  const { id } = await params;
  const { session, response } = await requireZone(request, 'any');
  if (response) return response;
  if (!/^\d+$/.test(id)) return fail('Evenimentul nu există.', 404);
  const ev = await getEvent(id);
  if (ev && !ev.contractId) await removeFromCalendar(id).catch((e) => console.error('[google]', e.message));
  const r = await deleteEvent(id);
  if (r.error) return fail(r.error, r.status);
  await logActivity({ zone: session.zone, actor: session.actorName, action: 'a șters un eveniment', target: r.title, detail: ev?.date || '' });
  return json({ ok: true });
}
