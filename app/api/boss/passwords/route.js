// Boss-ul schimbă parola echipei sau pe a lui: { zone: 'team' | 'boss', password, current }
// La parola boss-ului trebuie dată și parola actuală (dacă există).
// După schimbare, toți cei intrați cu parola veche trebuie să intre din nou (boss-ul rămâne intrat).
import { checkPassword, createToken, sessionCookie, zonePassword } from '@/lib/auth';
import { ZONES, MIN_PASSWORD, hashPassword } from '@/lib/password';
import { setSetting, logActivity } from '@/lib/store';
import { json, fail, readJson, requireZone } from '@/lib/http';

export const runtime = 'nodejs';

export async function POST(request) {
  const { session, response } = await requireZone(request, 'boss');
  if (response) return response;

  const body = await readJson(request);
  const zone = body?.zone;
  if (!ZONES[zone]) return fail('Zonă necunoscută.');
  const password = String(body.password || '');
  if (password.length < MIN_PASSWORD) return fail(`Parola trebuie să aibă minim ${MIN_PASSWORD} caractere.`);
  if (password.length > 200) return fail('Parola e prea lungă.');

  if (zone === 'boss' && (await zonePassword('boss'))) {
    const check = await checkPassword('boss', String(body.current || ''));
    if (!check.ok) return fail('Parola actuală nu e corectă.', 401);
  }
  if (zone === 'team' && (await zonePassword('boss')) && (await checkPassword('boss', password)).ok) {
    return fail('Parola echipei trebuie să fie diferită de parola boss-ului.');
  }
  if (zone === 'boss' && (await zonePassword('team')) && (await checkPassword('team', password)).ok) {
    return fail('Parola boss-ului trebuie să fie diferită de parola echipei.');
  }

  await setSetting(ZONES[zone].setting, hashPassword(password));
  await logActivity({ zone: 'boss', actor: session.actorName, action: `a schimbat parola ${ZONES[zone].label}` });

  // Schimbarea parolei boss-ului invalidează și sesiunea curentă: o refacem, ca boss-ul să rămână intrat.
  const headers = {};
  if (zone === 'boss') headers['Set-Cookie'] = sessionCookie(await createToken({ zone: 'boss' }), 'boss');
  return json({ ok: true }, 200, headers);
}
