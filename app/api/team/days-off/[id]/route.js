// Scoate o zi în care nu puteai. Doar a ta.
import { removeDayOff } from '@/lib/availability';
import { logActivity } from '@/lib/store';
import { fmtDay } from '@/lib/dates';
import { json, fail, requireZone } from '@/lib/http';

export const runtime = 'nodejs';

export async function DELETE(request, { params }) {
  const { id } = await params;
  const { session, response } = await requireZone(request, 'team');
  if (response) return response;
  if (!/^\d+$/.test(id)) return fail('Ziua nu există.', 404);
  const r = await removeDayOff(session.actor, id);
  if (r.error) return fail(r.error, r.status);
  await logActivity({ zone: 'team', actor: session.actorName, action: 'a scos o zi în care nu putea', target: fmtDay(r.day) });
  return json({ ok: true });
}
