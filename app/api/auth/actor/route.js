// „Cine ești?”, după parola echipei, fiecare își alege numele din listă.
import { sessionFromToken, cookieFromRequest, createToken, sessionCookie } from '@/lib/auth';
import { getMember, logActivity } from '@/lib/store';
import { json, fail, readJson, sameOrigin } from '@/lib/http';

export const runtime = 'nodejs';

export async function POST(request) {
  if (!sameOrigin(request)) return fail('Cerere respinsă.', 403);
  const session = await sessionFromToken(cookieFromRequest(request));
  if (!session) return fail('Trebuie să intri din nou.', 401);
  if (session.zone !== 'team') return fail('Boss-ul nu are nevoie să aleagă.', 400);

  const body = await readJson(request);
  const member = body?.actor ? await getMember(body.actor) : null;
  if (!member) return fail('Alege un nume din listă.');

  // Păstrează aceeași expirare: schimbarea numelui nu prelungește sesiunea.
  const token = await createToken({ zone: 'team', actor: member.slug, exp: session.exp });
  await logActivity({ zone: 'team', actor: member.name, action: 'a intrat' });
  const maxAge = Math.max(0, Math.floor((session.exp - Date.now()) / 1000));
  return json({ ok: true }, 200, { 'Set-Cookie': sessionCookie(token, 'team').replace(/Max-Age=\d+/, `Max-Age=${maxAge}`) });
}
