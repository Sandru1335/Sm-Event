// Primește formularul „Hai să ne cunoaștem” de pe site și îl pune în baza de date.
// Boss-ul îl vede în /boss/cereri, primește un email, iar clientul o confirmare (dacă emailul e setat).
import { addLead } from '@/lib/store';
import { notifyNewLead } from '@/lib/notify';
import { json, fail, readJson } from '@/lib/http';

export const runtime = 'nodejs';

const text = (v, max) => String(v ?? '').trim().slice(0, max);

// Limită simplă: maxim 5 cereri pe oră de pe același IP.
const recent = (globalThis.__smContactHits ??= new Map());
function tooMany(ip, t = Date.now()) {
  const hits = (recent.get(ip) || []).filter((x) => t - x < 60 * 60e3);
  hits.push(t);
  recent.set(ip, hits);
  return hits.length > 5;
}

export async function POST(req) {
  const body = await readJson(req);
  if (!body) return fail('Date invalide.');

  // Câmp ascuns pentru roboți: oamenii nu îl văd și nu îl completează.
  if (body.website) return json({ ok: true });

  const ip = (req.headers.get('x-forwarded-for') || '').split(',')[0].trim() || 'local';
  if (tooMany(ip)) return fail('Ai trimis deja mai multe cereri. Te sunăm noi în curând.', 429);

  const name = text(body.name, 80);
  const phone = text(body.phone, 30);
  if (!name || !phone) return fail('Completează numele și telefonul.');

  const lead = {
    name,
    phone,
    email: text(body.email, 120),
    date: '',
    dj: '',
    type: '',
    location: '',
    guests: null,
    message: text(body.message, 2000),
    contactWhen: text(body.contactWhen, 120),
    meetMode: '',
  };
  const id = await addLead(lead);
  await notifyNewLead({ ...lead, id });
  console.log('[cerere nouă]', id, name);

  return json({ ok: true });
}
