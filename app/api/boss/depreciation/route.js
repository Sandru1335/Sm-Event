// Cum se calculează amortizarea: în câți ani și cam câte evenimente pe an.
import { setDepreciationSettings } from '@/lib/finance';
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
  await setDepreciationSettings({ years, eventsPerYear });
  await logActivity({ zone: 'boss', actor: session.actorName, action: 'a schimbat amortizarea', target: `${years} ani, ${eventsPerYear} evenimente pe an` });
  return json({ ok: true });
}
