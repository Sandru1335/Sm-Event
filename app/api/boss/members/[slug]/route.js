// Scoate pe cineva din echipă (boss și echipă). Numele se schimbă din profil.
import { removeMember, logActivity } from '@/lib/store';
import { json, fail, requireZone } from '@/lib/http';

export const runtime = 'nodejs';

export async function DELETE(request, { params }) {
  const { slug } = await params;
  const { session, response } = await requireZone(request, 'any');
  if (response) return response;
  const m = await removeMember(slug);
  if (!m) return fail('Membrul nu există.', 404);
  await logActivity({ zone: session.zone, actor: session.actorName, action: 'a scos din echipă', target: m.name });
  return json({ ok: true });
}
