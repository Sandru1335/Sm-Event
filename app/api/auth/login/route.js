// Intrare cu parolă: { zone: 'team' | 'boss', password }
import { checkPassword, createToken, sessionCookie, clientIp, loginAttempt } from '@/lib/auth';
import { ZONES } from '@/lib/password';
import { logActivity } from '@/lib/store';
import { plural } from '@/lib/dates';
import { json, fail, readJson, sameOrigin } from '@/lib/http';

export const runtime = 'nodejs';

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

export async function POST(request) {
  if (!sameOrigin(request)) return fail('Cerere respinsă.', 403);
  const body = await readJson(request);
  const zone = body?.zone;
  if (!ZONES[zone]) return fail('Zonă necunoscută.');

  const { blocked, good } = await loginAttempt(zone, clientIp(request));
  if (blocked) return fail(`Prea multe încercări greșite. Încearcă din nou peste ${plural(blocked, 'minut', 'minute')}.`, 429);

  const result = await checkPassword(zone, String(body.password || ''));
  if (!result.ok) {
    if (result.status === 401) await wait(400); // încetinește încercările în serie
    else await good(); // parola nu e setată: nu e o greșeală
    return fail(result.error, result.status);
  }

  await good();
  if (zone === 'boss') await logActivity({ zone, actor: 'Boss', action: 'a intrat' });
  const token = await createToken({ zone });
  return json({ ok: true, needActor: zone === 'team' }, 200, { 'Set-Cookie': sessionCookie(token, zone) });
}
