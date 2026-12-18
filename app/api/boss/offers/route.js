// Ofertă nouă (ciornă) pentru o cerere: { leadId }
import { createOffer } from '@/lib/sales';
import { getLead, logActivity } from '@/lib/store';
import { json, fail, readJson, requireZone } from '@/lib/http';

export const runtime = 'nodejs';

export async function POST(request) {
  const { session, response } = await requireZone(request, 'boss');
  if (response) return response;
  const b = await readJson(request);
  const id = await createOffer(Number(b?.leadId));
  if (!id) return fail('Cererea nu există.', 404);
  const lead = await getLead(b.leadId);
  await logActivity({ zone: 'boss', actor: session.actorName, action: 'a început o ofertă', target: lead?.name || '' });
  return json({ ok: true, id });
}
