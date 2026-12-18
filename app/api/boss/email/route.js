// Emailurile: PUT = unde ajung notificările și care sunt pornite; POST = email de test.
import { setNotifySettings, sendNow, isEmail, mailConfig } from '@/lib/mail';
import { json, fail, readJson, requireZone } from '@/lib/http';

export const runtime = 'nodejs';

export async function PUT(request) {
  const { response } = await requireZone(request, 'boss');
  if (response) return response;
  const b = (await readJson(request)) || {};
  const to = String(b.to ?? '').trim();
  if (to && !isEmail(to)) return fail('Adresa de email nu e bună.');
  await setNotifySettings({
    to,
    newLead: Boolean(b.newLead),
    clientReceipt: Boolean(b.clientReceipt),
    accepted: Boolean(b.accepted),
    questionnaire: Boolean(b.questionnaire),
  });
  return json({ ok: true });
}

export async function POST(request) {
  const { response } = await requireZone(request, 'boss');
  if (response) return response;
  const b = (await readJson(request)) || {};
  if (!mailConfig().configured) return fail('Emailul nu e setat pe server.', 409);
  if (!isEmail(b.to)) return fail('Scrie adresa la care să trimit testul.');
  const r = await sendNow({
    to: b.to,
    subject: 'Test Sound Masters',
    text: 'Dacă citești asta, emailurile din aplicație funcționează.',
  });
  if (r.error) return fail(`Nu a plecat: ${r.error}`, 502);
  return json({ ok: true });
}
