// Numele unui membru, sau scoaterea lui din echipă. Doar boss-ul.
import { updateMember, removeMember, logActivity } from '@/lib/store';
import { json, fail, readJson, requireZone } from '@/lib/http';

export const runtime = 'nodejs';

export async function PATCH(request, { params }) {
  const { slug } = await params;
  const { session, response } = await requireZone(request, 'any');
  if (response) return response;
  const name = String((await readJson(request))?.name ?? '').trim().slice(0, 40);
  if (!name) return fail('Numele nu poate fi gol.');
  const r = await updateMember(slug, { name });
  if (!r) return fail('Membrul nu există.', 404);
  await logActivity({ zone: session.zone, actor: session.actorName, action: 'a redenumit', target: r.after.name, detail: r.before.name });
  return json({ ok: true, member: { slug: r.after.slug, name: r.after.name } });
}

export async function DELETE(request, { params }) {
  const { slug } = await params;
  const { session, response } = await requireZone(request, 'any');
  if (response) return response;
  const m = await removeMember(slug);
  if (!m) return fail('Membrul nu există.', 404);
  await logActivity({ zone: session.zone, actor: session.actorName, action: 'a scos din echipă', target: m.name });
  return json({ ok: true });
}
