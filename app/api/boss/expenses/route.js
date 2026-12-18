// Cheltuială nouă: generală sau legată de un eveniment.
import { addExpense, EXPENSE_LABEL } from '@/lib/finance';
import { toCents, fmtEur } from '@/lib/money';
import { logActivity } from '@/lib/store';
import { json, fail, readJson, requireZone } from '@/lib/http';

export const runtime = 'nodejs';

export async function POST(request) {
  const { session, response } = await requireZone(request, 'boss');
  if (response) return response;
  const b = (await readJson(request)) || {};
  const date = String(b.date || '');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return fail('Alege data.');
  const category = b.category || 'altele';
  if (!EXPENSE_LABEL[category]) return fail('Categorie necunoscută.');
  const amount = toCents(b.amount);
  if (!amount) return fail('Scrie suma.');
  const eventId = b.eventId ? Number(b.eventId) : null;
  if (eventId !== null && !Number.isInteger(eventId)) return fail('Eveniment invalid.');
  const description = String(b.description ?? '').trim().slice(0, 300);
  const r = await addExpense({ date, category, amount, description, eventId, createdBy: session.actorName });
  if (r.error) return fail(r.error, r.status);
  await logActivity({ zone: 'boss', actor: session.actorName, action: 'a trecut o cheltuială', target: EXPENSE_LABEL[category], detail: fmtEur(amount) });
  return json({ ok: true, id: r.id });
}
