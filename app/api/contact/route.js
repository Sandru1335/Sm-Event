// Primește formularul „Hai să ne cunoaștem” de pe site: devine un eveniment neconfirmat și apare în „De făcut”.
// Boss-ul primește un email, iar clientul o confirmare (dacă emailul e setat).
import { addLead, repeatLead } from '@/lib/store';
import { notifyNewLead } from '@/lib/notify';
import { checkPhone } from '@/lib/phone';
import { isEmail } from '@/lib/mail';
import { clientIp } from '@/lib/auth';
import { json, fail, readJson, sameOrigin } from '@/lib/http';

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
  if (!sameOrigin(req)) return fail('Cerere respinsă.', 403);
  const body = await readJson(req);
  if (!body) return fail('Date invalide.');

  // Câmp ascuns pentru roboți: oamenii nu îl văd și nu îl completează.
  if (body.website) return json({ ok: true });

  const name = text(body.name, 80);
  if (!name) return fail('Scrie-ne și numele.');
  const { phone, error } = checkPhone(body.phone, { required: true });
  if (error) return fail(error);
  const email = text(body.email, 120);
  if (email && !isEmail(email)) return fail('Emailul nu pare bun. Verifică-l sau lasă-l gol.');
  if (tooMany(clientIp(req))) return fail('Ai trimis deja mai multe cereri. Te sunăm noi în curând.', 429);

  const lead = {
    name,
    phone,
    email,
    date: '',
    dj: '',
    type: '',
    location: '',
    guests: null,
    message: text(body.message, 2000),
    contactWhen: text(body.contactWhen, 120),
    meetMode: '',
  };
  if (await repeatLead(lead)) return json({ ok: true });
  const id = await addLead(lead);
  await notifyNewLead({ ...lead, id });
  console.log('[cerere nouă]', id); // fără nume: jurnalul serverului nu e locul pentru date personale

  return json({ ok: true });
}
