import { sessionFromToken, cookieFromRequest, canAccess } from './auth.js';

export function json(data, status = 200, headers = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...headers },
  });
}

export const fail = (error, status = 400) => json({ error }, status);

export async function readJson(request) {
  try {
    const body = await request.json();
    return body && typeof body === 'object' ? body : null;
  } catch {
    return null;
  }
}

// Cererile care schimbă ceva trebuie să vină de pe același site (nu dintr-o pagină străină).
function sameOrigin(request) {
  if (['GET', 'HEAD'].includes(request.method)) return true;
  const origin = request.headers.get('origin');
  if (!origin) return true;
  try {
    const host = request.headers.get('x-forwarded-host') || request.headers.get('host');
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

// Întoarce { session } sau { response } (gata de trimis) dacă nu are acces la zonă.
// 'any': boss sau echipă (tot, în afară de bani și de parole). 'boss': doar boss-ul. 'team': doar un om din echipă.
// Echipa trebuie să fi ales cine e.
export async function requireZone(request, zone) {
  if (!sameOrigin(request)) return { response: fail('Cerere respinsă.', 403) };
  const session = await sessionFromToken(cookieFromRequest(request));
  if (!session) return { response: fail('Trebuie să intri din nou.', 401) };
  if (zone !== 'any' && !canAccess(session, zone)) return { response: fail(zone === 'boss' ? 'Doar boss-ul are acces aici.' : 'Intră cu parola echipei.', 403) };
  if (session.zone === 'team' && !session.actor) return { response: fail('Alege mai întâi cine ești.', 409) };
  return { session };
}

export { sameOrigin };
