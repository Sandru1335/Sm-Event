// Seria contractelor și numărul de la care continuă: { series, next }
import { setContractNumbering } from '@/lib/sales';
import { logActivity } from '@/lib/store';
import { todayInRomania } from '@/lib/dates';
import { json, fail, readJson, requireZone } from '@/lib/http';

export const runtime = 'nodejs';

export async function POST(request) {
  const { session, response } = await requireZone(request, 'boss');
  if (response) return response;
  const b = await readJson(request);
  const series = String(b?.series ?? '').trim().toUpperCase();
  if (!/^[A-Z0-9][A-Z0-9-]{0,14}$/.test(series)) return fail('Seria poate avea doar litere, cifre și cratimă (maxim 15).');
  const next = Number.parseInt(b.next, 10);
  if (!Number.isFinite(next) || next < 1 || next > 99999) return fail('Număr invalid.');
  const year = Number(todayInRomania().slice(0, 4));
  const r = await setContractNumbering(series, year, next);
  if (r.error) return fail(r.error);
  await logActivity({ zone: 'boss', actor: session.actorName, action: 'a setat numerotarea contractelor', target: `${series}-${year}/${String(next).padStart(3, '0')}` });
  return json({ ok: true });
}
