// Fișa evenimentului, partea care nu ține de eveniment: întâlnirea cu clientul și notițele boss-ului.
// Datele evenimentului (titlu, dată, loc, contact, status) se schimbă din eveniment, ca să fie un singur loc pentru ele.
import { updateLead, getLead, logActivity } from '@/lib/store';
import { json, fail, readJson, requireZone } from '@/lib/http';

export const runtime = 'nodejs';

const text = (v, max) => String(v ?? '').trim().slice(0, max);
const MEETING = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/;

export async function PATCH(request, { params }) {
  const { id } = await params;
  const { session, response } = await requireZone(request, 'boss');
  if (response) return response;
  if (!/^\d+$/.test(id)) return fail('Fișa nu există.', 404);

  const body = await readJson(request);
  if (!body) return fail('Date invalide.');

  const fields = {};
  let action = '';
  if ('meetingAt' in body) {
    if (body.meetingAt && !MEETING.test(body.meetingAt)) return fail('Alege ziua și ora întâlnirii.');
    fields.meetingAt = body.meetingAt || null;
    action = body.meetingAt ? `a stabilit întâlnirea (${body.meetingAt.replace('T', ' ')})` : 'a scos întâlnirea';
  }
  if ('notes' in body) fields.notes = text(body.notes, 2000);

  if (!(await getLead(id))) return fail('Fișa nu există.', 404);
  const lead = await updateLead(id, fields);
  if (!lead) return fail('Nimic de schimbat.');
  if (action) await logActivity({ zone: 'boss', actor: session.actorName, action, target: lead.name });
  return json({ ok: true, lead });
}
