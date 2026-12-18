import { deleteExpense } from '@/lib/finance';
import { json, fail, requireZone } from '@/lib/http';

export const runtime = 'nodejs';

export async function DELETE(request, { params }) {
  const { id } = await params;
  const { response } = await requireZone(request, 'boss');
  if (response) return response;
  if (!/^\d+$/.test(id) || !(await deleteExpense(id))) return fail('Cheltuiala nu există.', 404);
  return json({ ok: true });
}
