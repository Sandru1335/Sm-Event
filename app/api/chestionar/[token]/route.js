// Clientul salvează planificarea de pe pagina lui: planul serii și răspunsurile. Public, fără parolă: linkul e secretul.
import { saveAnswers, publicEvent } from '@/lib/events';
import { getPlanSettings } from '@/lib/planning';
import { logActivity } from '@/lib/store';
import { notifyQuestionnaire } from '@/lib/notify';
import { todayInRomania } from '@/lib/dates';
import { json, fail, readJson, sameOrigin } from '@/lib/http';

export const runtime = 'nodejs';

// Maxim 30 de salvări pe oră de pe același IP.
const hits = (globalThis.__smQuestionnaireHits ??= new Map());
function tooMany(ip, t = Date.now()) {
  const list = (hits.get(ip) || []).filter((x) => t - x < 60 * 60e3);
  list.push(t);
  hits.set(ip, list);
  return list.length > 30;
}

export async function POST(request, { params }) {
  const { token } = await params;
  if (!sameOrigin(request)) return fail('Cerere respinsă.', 403);
  const ip = (request.headers.get('x-forwarded-for') || '').split(',')[0].trim() || 'local';
  if (tooMany(ip)) return fail('Prea multe salvări. Încearcă din nou peste o oră.', 429);
  const b = await readJson(request);
  if (!b) return fail('Date invalide.');
  const { lockDays } = await getPlanSettings();
  const r = await saveAnswers(token, b.answers, todayInRomania(), { plan: b.plan, lockDays });
  if (r.error) return fail(r.error, r.status);
  await logActivity({ zone: 'client', actor: r.event.clientName || 'Client', action: 'a completat planificarea', target: r.event.title });
  await notifyQuestionnaire(r.event, r.prevSavedAt);
  return json({ ok: true, event: publicEvent(r.event) });
}
