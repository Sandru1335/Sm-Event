// Setări, Firma: datele firmei și plățile clientului.
import { setPortalSettings } from '@/lib/portal';
import { isEmail } from '@/lib/mail';
import { checkPhone } from '@/lib/phone';
import { logActivity } from '@/lib/store';
import { json, fail, readJson, requireZone } from '@/lib/http';

export const runtime = 'nodejs';

const text = (v, max) => String(v ?? '').trim().slice(0, max);
const days = (v) => {
  const n = Number.parseInt(v, 10);
  return Number.isInteger(n) && n >= 0 && n <= 120 ? n : null;
};
const NETS = { instagram: 'Instagram', facebook: 'Facebook', tiktok: 'TikTok' };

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
  const phone = checkPhone(b.phone);
  if (phone.error) return fail(phone.error);
  const office = checkPhone(b.officePhone);
  if (office.error) return fail(`Numărul pentru mesaje: ${office.error}`);
  const email = text(b.email, 120);
  if (email && !isEmail(email)) return fail('Adresa de email a firmei nu e bună.');
  const nets = {};
  for (const [k, label] of Object.entries(NETS)) {
    const v = text(b[k], 300);
    if (v && !/^https:\/\/\S+\.\S+$/.test(v)) return fail(`Linkul de ${label} trebuie să înceapă cu https://`);
    nets[k] = v;
  }
  await setPortalSettings({
    beneficiary: text(b.beneficiary, 120),
    cui: text(b.cui, 20),
    address: text(b.address, 200),
    phone: phone.phone || '',
    email,
    ...nets,
    iban,
    bank: text(b.bank, 80),
    advanceDays,
    balanceDays,
    officePhone: office.phone || '',
  });
  await logActivity({ zone: 'boss', actor: session.actorName, action: 'a schimbat datele firmei' });
  return json({ ok: true });
}
