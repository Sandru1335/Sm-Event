// Zilele în care nu poți. Fiecare își pune doar zilele lui. { from, to, note }
import { addDaysOff } from '@/lib/availability';
import { logActivity } from '@/lib/store';
import { todayInRomania, fmtDay } from '@/lib/dates';
import { json, fail, readJson, requireZone } from '@/lib/http';

export const runtime = 'nodejs';

export async function POST(request) {
  const { session, response } = await requireZone(request, 'team');
  if (response) return response;
  const b = await readJson(request);
  if (!b) return fail('Date invalide.');
  const from = String(b.from ?? '');
  const to = String(b.to ?? '') || from;
  const r = await addDaysOff(session.actor, from, to, String(b.note ?? '').trim().slice(0, 80), todayInRomania());
  if (r.error) return fail(r.error);
  await logActivity({ zone: 'team', actor: session.actorName, action: 'și-a pus zile în care nu poate', target: to !== from ? `${fmtDay(from)} - ${fmtDay(to)}` : fmtDay(from) });
  return json({ ok: true, added: r.added });
}
