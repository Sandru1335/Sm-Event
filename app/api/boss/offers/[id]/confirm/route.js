// Confirmăm noi oferta (clientul nu o acceptă online): se face contractul cu număr nou, avansul de 30%. { notes }
import { confirmOffer } from '@/lib/sales';
import { queueSync } from '@/lib/google';
import { logActivity } from '@/lib/store';
import { json, fail, readJson, requireZone } from '@/lib/http';

export const runtime = 'nodejs';

export async function POST(request, { params }) {
  const { id } = await params;
  const { session, response } = await requireZone(request, 'boss');
  if (response) return response;
  if (!/^\d+$/.test(id)) return fail('Oferta nu există.', 404);
  const b = await readJson(request);
  const r = await confirmOffer(id, { notes: String(b?.notes ?? '').trim().slice(0, 1000) });
  if (r.error) return fail(r.error, r.status);
  queueSync(r.contract.eventId);
  await logActivity({ zone: 'boss', actor: session.actorName, action: 'a făcut contractul', target: r.contract.code });
  return json({ ok: true, contract: r.contract });
}
