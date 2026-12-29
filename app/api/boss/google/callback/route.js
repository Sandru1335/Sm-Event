// Google trimite boss-ul înapoi aici după ce a dat acces.
import { finishConnect, syncAll } from '@/lib/google';
import { logActivity } from '@/lib/store';
import { todayInRomania } from '@/lib/dates';
import { requireZone } from '@/lib/http';
import { later } from '@/lib/background';

export const runtime = 'nodejs';

const back = (origin, q) =>
  new Response(null, {
    status: 302,
    headers: { Location: `${origin}/boss/setari?${new URLSearchParams(q)}#google`, 'Set-Cookie': 'sm_google_state=; Path=/api/boss/google; Max-Age=0' },
  });

export async function GET(request) {
  const url = new URL(request.url);
  const { session, response } = await requireZone(request, 'boss');
  if (response) return response;
  const cookie = /(?:^|;\s*)sm_google_state=([^;]+)/.exec(request.headers.get('cookie') || '')?.[1];
  if (!cookie || cookie !== url.searchParams.get('state')) return back(url.origin, { google: 'eroare', motiv: 'Linkul a expirat. Încearcă din nou.' });
  if (url.searchParams.get('error')) return back(url.origin, { google: 'eroare', motiv: 'Nu ai dat acces.' });
  try {
    await finishConnect(url.searchParams.get('code') || '', url.origin);
  } catch (e) {
    return back(url.origin, { google: 'eroare', motiv: e.message });
  }
  await logActivity({ zone: 'boss', actor: session.actorName, action: 'a conectat contul Google' });
  later('google', () => syncAll(todayInRomania()));
  return back(url.origin, { google: 'ok' });
}
