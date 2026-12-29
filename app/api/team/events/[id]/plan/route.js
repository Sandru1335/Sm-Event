// Echipa schimbă planul serii (și după ce s-a blocat pentru client) și notițele DJ-ului. { plan, djNotes }
import { saveTeamPlan } from '@/lib/events';
import { logActivity } from '@/lib/store';
import { json, fail, readJson, requireZone } from '@/lib/http';

export const runtime = 'nodejs';

export async function PUT(request, { params }) {
  const { id } = await params;
  const { session, response } = await requireZone(request, 'any');
  if (response) return response;
  if (!/^\d+$/.test(id)) return fail('Evenimentul nu există.', 404);
  const b = await readJson(request);
  if (!b) return fail('Date invalide.');
  const r = await saveTeamPlan(id, b);
  if (r.error) return fail(r.error, r.status);
  await logActivity({ zone: session.zone, actor: session.actorName, action: 'a schimbat planul serii', target: r.event.title });
  return json({ ok: true, plan: r.event.plan, djNotes: r.event.djNotes });
}
