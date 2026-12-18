import { updatePackage } from '@/lib/sales';
import { logActivity } from '@/lib/store';
import { json, fail, readJson, requireZone } from '@/lib/http';
import { cleanPackage } from '../clean';

export const runtime = 'nodejs';

export async function PATCH(request, { params }) {
  const { id } = await params;
  const { session, response } = await requireZone(request, 'boss');
  if (response) return response;
  if (!/^\d+$/.test(id)) return fail('Pachetul nu există.', 404);
  const p = cleanPackage(await readJson(request));
  if (p.error) return fail(p.error);
  const pkg = await updatePackage(id, p);
  if (!pkg) return fail('Pachetul nu există.', 404);
  await logActivity({
    zone: 'boss',
    actor: session.actorName,
    action: 'active' in p && Object.keys(p).length === 1 ? (p.active ? 'a reactivat pachetul' : 'a scos din ofertă pachetul') : 'a schimbat pachetul',
    target: pkg.name,
  });
  return json({ ok: true, package: pkg });
}
