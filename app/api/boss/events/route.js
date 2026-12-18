// Eveniment nou fără ofertă (doar boss-ul), cu fișa lui de client. Cele cu contract apar singure la confirmarea ofertei.
import { createEvent } from '@/lib/events';
import { queueSync } from '@/lib/google';
import { getMembers, logActivity } from '@/lib/store';
import { json, fail, readJson, requireZone } from '@/lib/http';
import { cleanEvent } from './clean';

export const runtime = 'nodejs';

export async function POST(request) {
  const { session, response } = await requireZone(request, 'boss');
  if (response) return response;
  const { fields, error } = cleanEvent(await readJson(request), await getMembers({ withRemoved: true }));
  if (error) return fail(error);
  if (!fields.title && !fields.clientName) return fail('Scrie un titlu sau numele clientului.');
  if (!fields.date) return fail('Alege data evenimentului.');
  const { id, leadId } = await createEvent(fields);
  queueSync(id);
  await logActivity({ zone: 'boss', actor: session.actorName, action: 'a adăugat un eveniment', target: fields.title || fields.clientName, detail: fields.date });
  return json({ ok: true, id, leadId });
}
