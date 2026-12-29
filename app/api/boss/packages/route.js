// Catalogul de pachete (cu prețuri) din care se fac ofertele. PUT: toată lista, dintr-o singură salvare.
import { savePackages } from '@/lib/sales';
import { logActivity } from '@/lib/store';
import { CATEGORY_LABEL, toCents } from '@/lib/money';
import { json, fail, readJson, requireZone } from '@/lib/http';

export const runtime = 'nodejs';

export async function PUT(request) {
  const { session, response } = await requireZone(request, 'any');
  if (response) return response;
  const b = await readJson(request);
  if (!Array.isArray(b?.packages) || b.packages.length > 200) return fail('Date invalide.');
  const list = [];
  for (const p of b.packages) {
    const name = String(p?.name ?? '').trim().slice(0, 80);
    if (!name) return fail('Fiecare pachet are nevoie de un nume.');
    if (!CATEGORY_LABEL[p.category]) return fail('Categorie necunoscută.');
    const price = toCents(p.price);
    if (price === null) return fail(`Preț invalid la „${name}”.`);
    list.push({ id: Number.isInteger(p.id) ? p.id : null, category: p.category, name, description: String(p.description ?? '').trim().slice(0, 300), price });
  }
  const removed = (Array.isArray(b.removed) ? b.removed : []).filter(Number.isInteger);
  const packages = await savePackages(list, removed);
  await logActivity({ zone: session.zone, actor: session.actorName, action: 'a schimbat pachetele' });
  return json({ ok: true, packages });
}
