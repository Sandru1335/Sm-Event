// { status, advance, advancePaid, balancePaid, notes }
import { updateContract, hideFee, CONTRACT_STATUSES } from '@/lib/sales';
import { eventIdForContract } from '@/lib/events';
import { queueSync } from '@/lib/google';
import { logActivity } from '@/lib/store';
import { toCents } from '@/lib/money';
import { json, fail, readJson, requireZone } from '@/lib/http';

export const runtime = 'nodejs';

const STATUS_LABEL = { in_asteptare: 'în așteptare', semnat: 'semnat', anulat: 'anulat' };

export async function PATCH(request, { params }) {
  const { id } = await params;
  const { session, response } = await requireZone(request, 'any');
  if (response) return response;
  if (!/^\d+$/.test(id)) return fail('Contractul nu există.', 404);
  const b = await readJson(request);
  if (!b) return fail('Date invalide.');
  const f = {};
  if ('status' in b) {
    if (!CONTRACT_STATUSES.includes(b.status)) return fail('Stare necunoscută.');
    f.status = b.status;
  }
  if ('advance' in b) {
    f.advance = toCents(b.advance);
    if (f.advance === null) return fail('Avans invalid.');
  }
  if ('advancePaid' in b) f.advancePaid = Boolean(b.advancePaid);
  if ('balancePaid' in b) f.balancePaid = Boolean(b.balancePaid);
  if ('notes' in b) f.notes = String(b.notes ?? '').trim().slice(0, 2000);

  const r = await updateContract(id, f);
  if (r.error) return fail(r.error, r.status);
  if (f.status) queueSync(await eventIdForContract(id));
  const what = f.status ? `a trecut contractul la „${STATUS_LABEL[f.status]}”` : 'advancePaid' in f
      ? (f.advancePaid ? 'a încasat avansul' : 'a scos încasarea avansului')
      : 'balancePaid' in f
        ? (f.balancePaid ? 'a încasat restul' : 'a scos încasarea restului')
        : 'a schimbat contractul';
  await logActivity({ zone: session.zone, actor: session.actorName, action: what, target: r.contract.code });
  return json({ ok: true, contract: hideFee(r.contract, session) });
}
