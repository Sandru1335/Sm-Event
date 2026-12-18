// Setările paginii clientului: datele de plată, termenele și textul contractului.
import { setPortalSettings } from '@/lib/portal';
import { logActivity } from '@/lib/store';
import { json, fail, readJson, requireZone } from '@/lib/http';

export const runtime = 'nodejs';

const days = (v) => {
  const n = Number.parseInt(v, 10);
  return Number.isInteger(n) && n >= 0 && n <= 120 ? n : null;
};

export async function PUT(request) {
  const { session, response } = await requireZone(request, 'boss');
  if (response) return response;
  const b = await readJson(request);
  if (!b) return fail('Date invalide.');
  const iban = String(b.iban ?? '').replace(/\s+/g, '').toUpperCase();
  if (iban && !/^[A-Z]{2}\d{2}[A-Z0-9]{10,30}$/.test(iban)) return fail('IBAN-ul nu pare bun.');
  const advanceDays = days(b.advanceDays);
  const balanceDays = days(b.balanceDays);
  if (advanceDays === null || balanceDays === null) return fail('Zilele trebuie să fie între 0 și 120.');
  await setPortalSettings({
    beneficiary: String(b.beneficiary ?? '').trim().slice(0, 120),
    iban,
    bank: String(b.bank ?? '').trim().slice(0, 80),
    advanceDays,
    balanceDays,
    terms: String(b.terms ?? '').trim().slice(0, 20000),
  });
  await logActivity({ zone: 'boss', actor: session.actorName, action: 'a schimbat setările paginii clientului' });
  return json({ ok: true });
}
