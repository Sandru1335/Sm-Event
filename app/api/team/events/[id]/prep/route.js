// Lista de pregătire a evenimentului: bifează un lucru. { item, done }
import { setPrep } from '@/lib/events';
import { getPlanSettings } from '@/lib/planning';
import { json, fail, readJson, requireZone } from '@/lib/http';

export const runtime = 'nodejs';

export async function POST(request, { params }) {
  const { id } = await params;
  const { response } = await requireZone(request, 'team');
  if (response) return response;
  if (!/^\d+$/.test(id)) return fail('Evenimentul nu există.', 404);
  const b = await readJson(request);
  const { prep } = await getPlanSettings();
  if (!b || !prep.includes(b.item)) return fail('Lucru necunoscut.');
  const r = await setPrep(id, b.item, Boolean(b.done));
  if (r.error) return fail(r.error, r.status);
  return json({ ok: true, prep: r.prep });
}
