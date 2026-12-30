// { status: 'trimisa' | 'ciorna' | 'refuzata' } sau { agreed: true | false }: clientul a acceptat oferta.
import { setOfferStatus, setOfferAgreed, getOffer, hideFee } from '@/lib/sales';
import { logActivity } from '@/lib/store';
import { json, fail, readJson, requireZone } from '@/lib/http';

export const runtime = 'nodejs';

const LABEL = { trimisa: 'a trimis oferta', ciorna: 'a pus oferta înapoi la ciornă', refuzata: 'a marcat oferta ca refuzată' };

export async function POST(request, { params }) {
  const { id } = await params;
  const { session, response } = await requireZone(request, 'any');
  if (response) return response;
  if (!/^\d+$/.test(id)) return fail('Oferta nu există.', 404);
  const b = await readJson(request);
  const agreed = typeof b?.agreed === 'boolean';
  if (!agreed && !LABEL[b?.status]) return fail('Stare necunoscută.');
  const r = agreed ? await setOfferAgreed(id, b.agreed) : await setOfferStatus(id, b.status);
  if (r.error) return fail(r.error, r.status);
  const offer = await getOffer(id);
  await logActivity({ zone: session.zone, actor: session.actorName, action: agreed ? (b.agreed ? 'a trecut oferta ca acceptată de client' : 'a scos acceptul clientului') : LABEL[b.status], target: offer.lead.name });
  return json({ ok: true, offer: hideFee(offer, session) });
}
