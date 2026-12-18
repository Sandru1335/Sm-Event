// Mesajele automate: care sunt pornite, linkul de recenzie și textele pentru clienți.
import { setAutoSettings, AUTO_MESSAGES, EDITABLE_TEXTS } from '@/lib/automessages';
import { logActivity } from '@/lib/store';
import { json, fail, readJson, requireZone } from '@/lib/http';

export const runtime = 'nodejs';

export async function PUT(request) {
  const { session, response } = await requireZone(request, 'boss');
  if (response) return response;
  const b = await readJson(request);
  if (!b) return fail('Date invalide.');
  const reviewUrl = String(b.reviewUrl ?? '').trim();
  if (reviewUrl && !/^https:\/\/\S+$/.test(reviewUrl)) return fail('Linkul de recenzie trebuie să înceapă cu https://');
  const texts = {};
  for (const k of EDITABLE_TEXTS) {
    const t = String(b.texts?.[k] ?? '').replace(/\r\n/g, '\n').slice(0, 3000);
    if (k !== 'thanks' && t.trim() && !t.includes('{link}')) return fail('Textul trebuie să păstreze {link}, ca clientul să ajungă pe pagina lui.');
    texts[k] = t;
  }
  await setAutoSettings({
    ...Object.fromEntries(AUTO_MESSAGES.map((m) => [m.key, Boolean(b[m.key])])),
    reviewUrl: reviewUrl.slice(0, 500),
    texts,
  });
  await logActivity({ zone: 'boss', actor: session.actorName, action: 'a schimbat mesajele automate' });
  return json({ ok: true });
}
