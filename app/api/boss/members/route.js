// Membru nou în echipă, doar cu numele. Doar boss-ul.
import { createMember, logActivity } from '@/lib/store';
import { json, fail, readJson, requireZone } from '@/lib/http';

export const runtime = 'nodejs';

export async function POST(request) {
  const { session, response } = await requireZone(request, 'any');
  if (response) return response;
  const name = String((await readJson(request))?.name ?? '').trim().slice(0, 40);
  if (!name) return fail('Scrie numele.');
  const m = await createMember(name);
  await logActivity({ zone: session.zone, actor: session.actorName, action: 'a adăugat în echipă', target: m.name });
  return json({ ok: true, member: { slug: m.slug, name: m.name } });
}
