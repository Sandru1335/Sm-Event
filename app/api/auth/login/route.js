// Intrare cu parolă: { zone: 'team' | 'boss', password }
import { checkPassword, createToken, sessionCookie, clientIp, loginBlocked, loginFailed, loginSucceeded } from '@/lib/auth';
import { ZONES } from '@/lib/password';
import { logActivity } from '@/lib/store';
import { json, fail, readJson, sameOrigin } from '@/lib/http';

export const runtime = 'nodejs';

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

export async function POST(request) {
  if (!sameOrigin(request)) return fail('Cerere respinsă.', 403);
  const body = await readJson(request);
  const zone = body?.zone;
  if (!ZONES[zone]) return fail('Zonă necunoscută.');

  const ip = clientIp(request);
  const blocked = loginBlocked(zone, ip);
  if (blocked) return fail(`Prea multe încercări greșite. Încearcă din nou peste ${blocked} ${blocked === 1 ? 'minut' : 'minute'}.`, 429);

  const result = await checkPassword(zone, String(body.password || ''));
  if (!result.ok) {
    if (result.status === 401) {
      loginFailed(zone, ip);
      await wait(400); // încetinește încercările în serie
      await logActivity({ zone, actor: ip, action: 'parolă greșită' });
    }
    return fail(result.error, result.status);
  }

  loginSucceeded(zone, ip);
  if (zone === 'boss') await logActivity({ zone, actor: 'Boss', action: 'a intrat' });
  const token = await createToken({ zone });
  return json({ ok: true, needActor: zone === 'team' }, 200, { 'Set-Cookie': sessionCookie(token, zone) });
}
