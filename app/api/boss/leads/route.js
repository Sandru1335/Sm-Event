// Cerere adăugată de mână de boss (ex. un client care a sunat).
import { addLead, logActivity } from '@/lib/store';
import { json, fail, readJson, requireZone } from '@/lib/http';

export const runtime = 'nodejs';

const text = (v, max) => String(v ?? '').trim().slice(0, max);

export async function POST(request) {
  const { session, response } = await requireZone(request, 'boss');
  if (response) return response;
  const b = await readJson(request);
  if (!b) return fail('Date invalide.');
  const name = text(b.name, 80);
  const phone = text(b.phone, 30);
  if (!name || !phone) return fail('Completează numele și telefonul.');
  const id = await addLead({
    source: ['telefon', 'whatsapp', 'instagram', 'recomandare', 'altul'].includes(b.source) ? b.source : 'telefon',
    name,
    phone,
    email: text(b.email, 120),
    date: /^\d{4}-\d{2}-\d{2}$/.test(b.date || '') ? b.date : '',
    type: text(b.type, 60),
    message: text(b.message, 2000),
    contactWhen: text(b.contactWhen, 120),
    meetMode: '',
  });
  await logActivity({ zone: 'boss', actor: session.actorName, action: 'a adăugat o cerere', target: name });
  return json({ ok: true, id });
}
