// Setări → Seara: momentele de pornire pe tip de eveniment, blocarea planului și lista de pregătire.
import { setPlanSettings } from '@/lib/planning';
import { logActivity } from '@/lib/store';
import { json, fail, readJson, requireZone } from '@/lib/http';

export const runtime = 'nodejs';

export async function PUT(request) {
  const { session, response } = await requireZone(request, 'any');
  if (response) return response;
  const b = await readJson(request);
  if (!b || typeof b.templates !== 'object' || !Array.isArray(b.prep)) return fail('Date invalide.');
  const lockDays = Number.parseInt(b.lockDays, 10);
  if (!Number.isInteger(lockDays) || lockDays < 0 || lockDays > 60) return fail('Zilele de blocare trebuie să fie între 0 și 60.');
  const saved = await setPlanSettings({ templates: b.templates, lockDays, prep: b.prep });
  await logActivity({ zone: session.zone, actor: session.actorName, action: 'a schimbat setările serii' });
  return json({ ok: true, ...saved });
}
