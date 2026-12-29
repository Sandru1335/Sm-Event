// Amortizarea: în câți ani, cam câte evenimente pe an și prețurile de achiziție schimbate ({ id echipament: preț în euro }).
import { setDepreciationSettings } from '@/lib/finance';
import { updateEquipment } from '@/lib/warehouse';
import { toCents } from '@/lib/money';
import { logActivity } from '@/lib/store';
import { json, fail, readJson, requireZone } from '@/lib/http';

export const runtime = 'nodejs';

export async function PUT(request) {
  const { session, response } = await requireZone(request, 'boss');
  if (response) return response;
  const b = (await readJson(request)) || {};
  const years = Number.parseInt(b.years, 10);
  const eventsPerYear = Number.parseInt(b.eventsPerYear, 10);
  if (!(years >= 1 && years <= 20)) return fail('Anii trebuie să fie între 1 și 20.');
  if (!(eventsPerYear >= 1 && eventsPerYear <= 500)) return fail('Evenimentele pe an trebuie să fie între 1 și 500.');
  const prices = Object.entries(b.prices && typeof b.prices === 'object' ? b.prices : {}).map(([id, v]) => [id, toCents(v || 0)]);
  if (prices.some(([id, c]) => !/^\d+$/.test(id) || c === null)) return fail('Un preț nu e bun. Scrie doar suma, de exemplu 1200.');
  await setDepreciationSettings({ years, eventsPerYear });
  for (const [id, purchasePrice] of prices) {
    const r = await updateEquipment(id, { purchasePrice });
    if (r.error) return fail(r.error, r.status);
  }
  await logActivity({ zone: 'boss', actor: session.actorName, action: 'a schimbat amortizarea', target: `${years} ani, ${eventsPerYear} evenimente pe an` });
  return json({ ok: true });
}
