// Clientul acceptă oferta pe pagina lui: bifează că a citit și își scrie numele. Public, fără parolă: linkul e secretul.
import { acceptOnPortal } from '@/lib/portal';
import { logActivity } from '@/lib/store';
import { notifyAccepted } from '@/lib/notify';
import { queueSync } from '@/lib/google';
import { todayInRomania } from '@/lib/dates';
import { json, fail, readJson, sameOrigin } from '@/lib/http';

export const runtime = 'nodejs';

// Maxim 10 încercări pe oră de pe același IP.
const hits = (globalThis.__smPortalHits ??= new Map());
function tooMany(ip, t = Date.now()) {
  const list = (hits.get(ip) || []).filter((x) => t - x < 60 * 60e3);
  list.push(t);
  hits.set(ip, list);
  return list.length > 10;
}

export async function POST(request, { params }) {
  const { token } = await params;
  if (!sameOrigin(request)) return fail('Cerere respinsă.', 403);
  const ip = (request.headers.get('x-forwarded-for') || '').split(',')[0].trim() || 'local';
  if (tooMany(ip)) return fail('Prea multe încercări. Încearcă din nou peste o oră.', 429);
  const b = await readJson(request);
  if (!b) return fail('Date invalide.');
  if (b.agree !== true) return fail('Bifează că ai citit oferta.');
  const name = String(b.name ?? '').replace(/\s+/g, ' ').trim().slice(0, 120);
  if (name.length < 3) return fail('Scrie-ți numele complet.');

  const r = await acceptOnPortal(token, name, todayInRomania());
  if (r.error) return fail(r.error, r.status);
  if (r.eventId) queueSync(r.eventId);
  await logActivity({ zone: 'client', actor: name, action: 'a acceptat oferta', target: r.code });
  await notifyAccepted({ lead: r.lead, code: r.code });
  return json({ ok: true, code: r.code });
}
