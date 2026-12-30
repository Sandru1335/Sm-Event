// Template-urile ofertei și contractului. Doar boss-ul: echipa primește 403.
import { saveTemplate } from '@/lib/templateStore';
import { unknownFields, CONTRACT_FIELDS, OFFER_FIELDS } from '@/lib/templates';
import { getPackages } from '@/lib/sales';
import { logActivity } from '@/lib/store';
import { json, fail, readJson, requireZone } from '@/lib/http';

export const runtime = 'nodejs';

const text = (v, max) => String(v ?? '').trim().slice(0, max);
const wrong = (list) => `${list.length === 1 ? 'Câmpul' : 'Câmpurile'} ${list.map((k) => `{${k}}`).join(', ')} nu există. Alege din listă.`;

const READ = {
  async oferta(b) {
    const validDays = b.validDays === '' || b.validDays == null ? '' : Number.parseInt(b.validDays, 10);
    if (validDays !== '' && !(validDays >= 1 && validDays <= 365)) return { error: 'Valabilitatea trebuie să fie între 1 și 365 de zile, sau goală.' };
    const known = new Set((await getPackages()).map((p) => p.id));
    const packages = (Array.isArray(b.packages) ? b.packages : [])
      .map((p) => ({ id: Number(p?.id), qty: Math.min(999, Math.max(1, Number.parseInt(p?.qty, 10) || 1)) }))
      .filter((p) => known.has(p.id))
      .slice(0, 40);
    const message = text(b.message, 2000);
    if (!message.includes('{link}')) return { error: 'Mesajul are nevoie de câmpul {link}: fără el, clientul nu poate deschide oferta.' };
    const bad = unknownFields(message, OFFER_FIELDS);
    if (bad.length) return { error: wrong(bad) };
    return { kind: 'offer', value: { validDays, packages, note: text(b.note, 1000), conditions: text(b.conditions, 6000), message } };
  },
  async contract(b) {
    const clauses = (Array.isArray(b.clauses) ? b.clauses : [])
      .map((c) => ({ title: text(c?.title, 120), text: text(c?.text, 8000) }))
      .filter((c) => c.title || c.text)
      .slice(0, 60);
    if (!clauses.length) return { error: 'Contractul are nevoie de cel puțin o clauză.' };
    const bad = unknownFields(clauses.map((c) => `${c.title}\n${c.text}`).join('\n'), CONTRACT_FIELDS);
    if (bad.length) return { error: wrong(bad) };
    return { kind: 'contract', value: { clauses } };
  },
};

export async function PUT(request, { params }) {
  const { kind } = await params;
  const { session, response } = await requireZone(request, 'boss');
  if (response) return response;
  if (!Object.hasOwn(READ, kind)) return fail('Template necunoscut.', 404);
  const b = await readJson(request);
  if (!b) return fail('Date invalide.');
  const r = await READ[kind](b);
  if (r.error) return fail(r.error);
  await saveTemplate(r.kind, r.value);
  await logActivity({ zone: 'boss', actor: session.actorName, action: `a schimbat template-ul de ${kind === 'oferta' ? 'ofertă' : 'contract'}` });
  return json({ ok: true });
}
