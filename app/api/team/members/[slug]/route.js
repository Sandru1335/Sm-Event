// Salvează profilul unui om din echipă: numele, textele, link-urile, mixurile și emailul pentru invitațiile din calendar.
import { getMember, updateMember, publicMember, logActivity } from '@/lib/store';
import { isEmail } from '@/lib/mail';
import { parseMix, MAX_MIXES } from '@/lib/mixes';
import { json, fail, readJson, requireZone } from '@/lib/http';

export const runtime = 'nodejs';

const text = (v, max) => String(v ?? '').trim().slice(0, max);
const LINK_KEYS = ['instagram', 'tiktok', 'soundcloud', 'mixcloud', 'youtube'];

function cleanLink(v) {
  const s = text(v, 300);
  if (!s) return '';
  try {
    const u = new URL(/^https?:\/\//i.test(s) ? s : `https://${s}`);
    return u.protocol === 'https:' || u.protocol === 'http:' ? u.toString() : '';
  } catch {
    return '';
  }
}

const LABELS = { name: 'numele', mixes: 'mixurile', tagline: 'fraza', bio: 'descrierea', links: 'link-urile', email: 'emailul' };

export async function PATCH(request, { params }) {
  const { slug } = await params;
  const { session, response } = await requireZone(request, 'any');
  if (response) return response;

  const body = await readJson(request);
  if (!body) return fail('Date invalide.');

  const fields = {};
  if ('name' in body) {
    fields.name = text(body.name, 40);
    if (!fields.name) return fail('Numele nu poate fi gol.');
  }
  if ('tagline' in body) fields.tagline = text(body.tagline, 140);
  if ('bio' in body) fields.bio = text(body.bio, 900);
  if ('email' in body) {
    const e = text(body.email, 120);
    if (e && !isEmail(e)) return fail('Adresa de email nu e bună.');
    fields.email = e;
  }
  if (body.links && typeof body.links === 'object') {
    fields.links = {};
    for (const k of LINK_KEYS) if (k in body.links) fields.links[k] = cleanLink(body.links[k]);
  }
  if ('mixes' in body) {
    const raw = (Array.isArray(body.mixes) ? body.mixes : String(body.mixes ?? '').split('\n')).map((s) => String(s).trim()).filter(Boolean);
    if (raw.length > MAX_MIXES) return fail(`Maxim ${MAX_MIXES} mixuri.`);
    const bad = raw.filter((s) => !parseMix(s));
    if (bad.length) return fail(`Linkul nu e de pe SoundCloud, Mixcloud sau YouTube: ${bad[0].slice(0, 80)}`);
    fields.mixes = [...new Set(raw.map((s) => parseMix(s).url))];
  }

  // Link-urile care nu s-au trimis rămân cum erau.
  if (fields.links) {
    const current = await getMember(slug);
    if (current) fields.links = { ...current.links, ...fields.links };
  }

  const result = await updateMember(slug, fields);
  if (!result) return fail('Profilul nu există.', 404);
  const member = result.after;

  const changed = Object.keys(fields).filter((k) => JSON.stringify(result.before[k]) !== JSON.stringify(member[k]));
  if (changed.length) {
    await logActivity({ zone: session.zone, actor: session.actorName, action: 'a schimbat profilul', target: member.name, detail: changed.map((k) => LABELS[k] || k).join(', ') });
  }

  return json({ ok: true, member: { ...publicMember(member), email: member.email } });
}
