// Ce emailuri trimite aplicația și cum arată. Text simplu, scurt, cu link spre locul unde se rezolvă.
// Nu aruncă erori: o notificare ratată nu trebuie să strice cererea clientului.

import { queueMail, getNotifySettings, siteUrl, isEmail } from './mail.js';
import { fmtDay } from './dates.js';
import { contact } from './content.js';

const link = (path) => (siteUrl() ? `${siteUrl()}${path}` : '');
const lines = (...l) => l.filter((x) => x !== null && x !== undefined && x !== false).join('\n');

async function toBoss(kind, subject, text, replyTo) {
  const s = await getNotifySettings();
  if (!s[kind] || !isEmail(s.to)) return { skipped: true };
  return queueMail({ to: s.to, subject, text, replyTo, kind });
}

const safe = (fn) => (...a) => fn(...a).catch((e) => (console.error('[notificare]', e.message), { error: e.message }));

// Cerere nouă de pe site: boss-ul primește detaliile, clientul primește confirmarea (dacă a lăsat email).
export const notifyNewLead = safe(async (lead) => {
  const when = lead.date ? fmtDay(lead.date) : 'fără dată';
  const boss = await toBoss(
    'newLead',
    `Client nou: ${lead.name}`,
    lines(
      `${lead.name} vrea să ne cunoaștem. Sună-l să stabiliți întâlnirea.`,
      '',
      `Telefon: ${lead.phone}`,
      lead.email && `Email: ${lead.email}`,
      lead.contactWhen && `Când îl prinzi: ${lead.contactWhen}`,
      lead.type && `Eveniment: ${lead.type}`,
      lead.date && `Data: ${when}`,
      lead.message && `\nMesaj:\n${lead.message}`,
      lead.id && link(`/boss/clienti/${lead.id}`) && `\nFișa evenimentului: ${link(`/boss/clienti/${lead.id}`)}`
    ),
    lead.email
  );
  const s = await getNotifySettings();
  let client = { skipped: true };
  if (s.clientReceipt && isEmail(lead.email)) {
    const first = lead.name.split(' ')[0];
    client = await queueMail({
      to: lead.email,
      kind: 'clientReceipt',
      replyTo: isEmail(s.to) ? s.to : '',
      subject: 'Hai să ne cunoaștem | Sound Masters',
      text: lines(
        `Bună, ${first}!`,
        '',
        `Mulțumim că ne-ai scris. Te sunăm la ${lead.phone}${lead.contactWhen ? ` (${lead.contactWhen})` : ''} să stabilim întâlnirea. Durează 30-40 de minute, e gratuită, iar după ea îți trimitem oferta.`,
        '',
        'Dacă vrei să ne spui ceva între timp, răspunde la acest email.',
        '',
        'Sound Masters',
        contact.phone.includes('X') ? null : contact.phone
      ),
    });
  }
  return { boss, client };
});

// Clientul a completat planificarea. Trimitem doar la prima salvare sau după o pauză de 6 ore,
// ca să nu vină un email la fiecare corectură.
export const notifyQuestionnaire = safe(async (event, prevSavedAt) => {
  if (prevSavedAt && Date.now() - Date.parse(prevSavedAt) < 6 * 3600e3) return { skipped: true };
  return toBoss(
    'questionnaire',
    `Planificare ${prevSavedAt ? 'actualizată' : 'completată'}: ${event.title}`,
    lines(
      `${event.clientName || 'Clientul'} a ${prevSavedAt ? 'schimbat' : 'completat'} planificarea pentru ${event.title}${event.date ? `, ${fmtDay(event.date)}` : ''}.`,
      event.leadId && link(`/boss/clienti/${event.leadId}?tab=chestionar`) && `\nPlanificarea: ${link(`/boss/clienti/${event.leadId}?tab=chestionar`)}`
    )
  );
});

// Clientul a acceptat oferta pe pagina lui. Contractul are deja număr; boss-ul verifică avansul.
export const notifyAccepted = safe(async ({ lead, code }) =>
  toBoss(
    'accepted',
    `${lead.name} a acceptat oferta`,
    lines(
      `${lead.name} a acceptat oferta pe pagina lui${lead.date ? ` pentru ${fmtDay(lead.date)}` : ''}. Contractul ${code} e semnat.`,
      'Urmează avansul: când îl primești, bifează-l pe fișă.',
      link(`/boss/clienti/${lead.id}?tab=oferta`) && `\nFișa evenimentului: ${link(`/boss/clienti/${lead.id}?tab=oferta`)}`
    )
  )
);
