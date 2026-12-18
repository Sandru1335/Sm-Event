// Banii unui eveniment: onorariile echipei și venitul (doar la evenimentele fără contract).
import { setPay, setEventRevenue, eventMoney } from '@/lib/finance';
import { toCents } from '@/lib/money';
import { getMembers } from '@/lib/store';
import { json, fail, readJson, requireZone } from '@/lib/http';

export const runtime = 'nodejs';

export async function PUT(request, { params }) {
  const { id } = await params;
  const { response } = await requireZone(request, 'boss');
  if (response) return response;
  if (!/^\d+$/.test(id)) return fail('Evenimentul nu există.', 404);
  const b = (await readJson(request)) || {};
  const before = await eventMoney(id);
  if (!before) return fail('Evenimentul nu există.', 404);

  if ('revenue' in b) {
    if (before.hasContract) return fail('Venitul vine din contract. Schimbă-l pe ofertă.', 409);
    const c = toCents(b.revenue);
    if (c === null) return fail('Venit invalid.');
    await setEventRevenue(id, c);
  }
  if ('pay' in b) {
    if (!Array.isArray(b.pay) || b.pay.length > 30) return fail('Onorariile sunt invalide.');
    const known = new Set((await getMembers({ withRemoved: true })).map((m) => m.slug));
    const list = [];
    for (const p of b.pay) {
      const amount = toCents(p?.amount);
      if (amount === null) return fail('Sumă invalidă la onorarii.');
      const member = p?.member ? String(p.member) : '';
      if (member && !known.has(member)) return fail('Cineva din echipă nu există.');
      const note = String(p?.note ?? '').trim().slice(0, 120);
      if (!member && !note) return fail('La un onorariu fără om din echipă, scrie pentru cine e.');
      list.push({ id: Number(p?.id) || null, member, amount, paid: Boolean(p?.paid), note });
    }
    const r = await setPay(id, list);
    if (r.error) return fail(r.error, r.status);
  }
  return json({ ok: true, money: await eventMoney(id) });
}
