// Catalogul de pachete (cu prețuri) din care se fac ofertele.
import { createPackage } from '@/lib/sales';
import { logActivity } from '@/lib/store';
import { CATEGORY_LABEL } from '@/lib/money';
import { json, fail, readJson, requireZone } from '@/lib/http';
import { cleanPackage } from './clean';

export const runtime = 'nodejs';

export async function POST(request) {
  const { session, response } = await requireZone(request, 'any');
  if (response) return response;
  const p = cleanPackage(await readJson(request), true);
  if (p.error) return fail(p.error);
  const pkg = await createPackage(p);
  await logActivity({ zone: session.zone, actor: session.actorName, action: 'a adăugat pachetul', target: `${CATEGORY_LABEL[pkg.category]}: ${pkg.name}` });
  return json({ ok: true, package: pkg });
}
