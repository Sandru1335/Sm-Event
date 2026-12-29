// Cele șase mesaje automate. Pleacă pe email, singure, o dată pe oră între 9 și 20.
// Fiecare pleacă o singură dată pentru același lucru (ținut minte în auto_sent).
// Cele legate de o întârziere se uită doar la ce e recent (o săptămână sau o lună), ca la prima pornire
// să nu plece mesaje pentru clienți vechi.
// Fiecare se oprește din Setări. Textele pentru clienți se schimbă tot de acolo.

import { getDb, now } from './db.js';
import { queueMail, getNotifySettings, mailConfig, siteUrl, isEmail } from './mail.js';
import { getClients } from './clients.js';
import { getMembers } from './store.js';
import { todayInRomania, plural } from './dates.js';
import { firstName, theEvent } from './wording.js';
import { fmtEur } from './money.js';
import { getCompany } from './portal.js';

export const AUTO_MESSAGES = [
  { key: 'callReminder', who: 'tie', label: 'Cerere nesunată după 24 de ore', hint: 'Primești un email cu numele și telefonul.' },
  { key: 'offerFollowup', who: 'tie', label: 'Ofertă fără răspuns după 3 zile', hint: 'Primești un email: revino la X.' },
  { key: 'advanceReminder', who: 'client', label: 'Avans neplătit la 5 zile după confirmare', hint: 'Clientul primește reamintirea cu linkul spre Plăți. Tu primești o copie.' },
  { key: 'planningReminder', who: 'client', label: 'Planificarea necompletată, cu 30 și apoi cu 10 zile înainte', hint: 'Clientul primește linkul spre Planificare.' },
  { key: 'teamDayBefore', who: 'echipa', label: 'Ziua dinainte de eveniment', hint: 'Fiecare om trecut la eveniment primește ora, adresa, contactul și linkul spre fișă.' },
  { key: 'thanks', who: 'client', label: 'La 2 zile după eveniment', hint: 'Clientul primește mulțumirile și linkul de recenzie, dacă l-ai pus.' },
];

export const EDITABLE_TEXTS = ['advanceReminder', 'planningReminder', 'thanks'];

export const DEFAULT_TEXTS = {
  advanceReminder: [
    'Bună, {prenume}!',
    '',
    'Îți amintim de avansul de {suma} pentru {eveniment}. Datele de plată sunt pe pagina ta:',
    '{link}',
    '',
    'Dacă l-ai trimis deja, mulțumim și ignoră mesajul.',
    '',
    'Sound Masters',
  ].join('\n'),
  planningReminder: [
    'Bună, {prenume}!',
    '',
    'Până la {eveniment} mai avem {zile}. Ca să pregătim seara cum vrei, completează planificarea pe pagina ta. Durează cam 5 minute:',
    '{link}',
    '',
    'Sound Masters',
  ].join('\n'),
  thanks: [
    'Bună, {prenume}!',
    '',
    'Îți mulțumim că ne-ai avut alături la {eveniment}. Ne-am bucurat să fim acolo.',
    '',
    '{recenzie}',
    'Sound Masters',
  ].join('\n'),
};

export const SUBJECTS = {
  advanceReminder: 'Avansul pentru {eveniment}',
  planningReminder: 'Hai să pregătim {eveniment}',
  thanks: 'Mulțumim! | Sound Masters',
};

const DEFAULTS = {
  callReminder: true,
  offerFollowup: true,
  advanceReminder: true,
  planningReminder: true,
  teamDayBefore: true,
  thanks: true,
  reviewUrl: '',
  texts: {},
};

export async function getAutoSettings() {
  const db = await getDb();
  const r = await db.get("SELECT value FROM settings WHERE key = 'auto'");
  let saved = {};
  try {
    saved = r ? JSON.parse(r.value) : {};
  } catch {}
  return { ...DEFAULTS, ...saved, texts: { ...DEFAULT_TEXTS, ...(saved.texts || {}) } };
}

export async function setAutoSettings(s) {
  const db = await getDb();
  // Textele lăsate ca la început nu se salvează: dacă le îmbunătățim, le primești și tu.
  const texts = Object.fromEntries(Object.entries(s.texts || {}).filter(([k, v]) => EDITABLE_TEXTS.includes(k) && v.trim() && v !== DEFAULT_TEXTS[k]));
  await db.run(
    `INSERT INTO settings (key, value, updated_at) VALUES ('auto', ?, ?)
     ON CONFLICT (key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`,
    [JSON.stringify({ ...DEFAULTS, ...s, texts }), now()]
  );
}

const fill = (tpl, vars) => tpl.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? vars[k] : m)).replace(/\n{3,}/g, '\n\n');
const DAY = 864e5;
const daysTo = (day, today) => Math.round((Date.parse(day) - Date.parse(today)) / DAY);
const hoursSince = (iso, nowMs) => (nowMs - Date.parse(iso)) / 36e5;

function hourInRomania(nowMs) {
  return Number(new Intl.DateTimeFormat('en-GB', { hour: '2-digit', hour12: false, timeZone: 'Europe/Bucharest' }).format(new Date(nowMs)));
}

// Ține minte că a plecat. Întoarce false dacă plecase deja.
async function claim(db, kind, ref, leadId) {
  const r = await db.get('INSERT INTO auto_sent (kind, ref, lead_id, sent_at) VALUES (?, ?, ?, ?) ON CONFLICT (kind, ref) DO NOTHING RETURNING kind', [kind, String(ref), leadId ?? null, now()]);
  return Boolean(r);
}

export async function runAutoMessages({ nowMs = Date.now(), today = todayInRomania(new Date(nowMs)), force = false } = {}) {
  if (!mailConfig().configured) return { skipped: 'fără SMTP' };
  if (!force) {
    const h = hourInRomania(nowMs);
    if (h < 9 || h >= 20) return { skipped: 'noaptea' };
  }
  const site = siteUrl();
  const s = await getAutoSettings();
  const notify = await getNotifySettings();
  const bossTo = isEmail(notify.to) ? notify.to : '';
  const db = await getDb();
  const clients = await getClients(today);
  const sent = [];

  const toBoss = async (kind, ref, leadId, subject, text) => {
    if (!bossTo || !(await claim(db, kind, ref, leadId))) return;
    await queueMail({ to: bossTo, subject, text, kind: `auto.${kind}` });
    sent.push(`${kind}:${ref}`);
  };
  const toClient = async (kind, ref, c, vars) => {
    const to = [c.lead.email, c.event?.clientEmail].find(isEmail);
    if (!to || !site || !(await claim(db, kind, ref, c.lead.id))) return false;
    await queueMail({ to, subject: fill(SUBJECTS[kind], vars), text: fill(s.texts[kind], vars), replyTo: bossTo, kind: `auto.${kind}` });
    sent.push(`${kind}:${ref}`);
    return true;
  };
  const fiche = (c, tab = '') => (site && c.event ? `\n\nFișa: ${site}/boss/evenimente/${c.event?.id}${tab ? `?tab=${tab}` : ''}` : '');

  for (const c of clients) {
    const l = c.lead;
    const ev = c.event;
    const vars = {
      prenume: firstName(l.name),
      nume: l.name,
      eveniment: theEvent(c.date),
      link: site ? `${site}/client/${l.portalToken}` : '',
    };

    // 1. Cerere de pe site, nesunată de o zi.
    if (s.callReminder && c.stage === 'nou' && l.source === 'site' && hoursSince(l.createdAt, nowMs) >= 24 && hoursSince(l.createdAt, nowMs) < 7 * 24) {
      await toBoss('callReminder', l.id, l.id, `De sunat: ${l.name}`, `${l.name} a scris acum ${plural(Math.floor(hoursSince(l.createdAt, nowMs) / 24), 'zi', 'zile')} și așteaptă un telefon.\nTelefon: ${l.phone}${l.contactWhen ? `\nCând îl prinzi: ${l.contactWhen}` : ''}${fiche(c)}`);
    }

    // 2. Ofertă trimisă fără răspuns de 3 zile.
    const lastSent = c.offers.filter((o) => o.status === 'trimisa' && o.sentAt).at(-1);
    if (s.offerFollowup && c.stage === 'oferta' && lastSent && hoursSince(lastSent.sentAt, nowMs) >= 72 && hoursSince(lastSent.sentAt, nowMs) < 30 * 24) {
      await toBoss('offerFollowup', lastSent.id, l.id, `Revino la ${l.name}`, `Oferta pentru ${l.name} (${fmtEur(lastSent.total)}) e trimisă de ${plural(Math.floor(hoursSince(lastSent.sentAt, nowMs) / 24), 'zi', 'zile')}, fără răspuns. ${l.seenAt > lastSent.sentAt ? 'Clientul a deschis-o.' : 'Clientul n-a deschis-o încă.'}\nTelefon: ${l.phone}${fiche(c, 'oferta')}`);
    }

    // 3. Avansul neplătit la 5 zile după contract.
    const k = c.contract;
    if (s.advanceReminder && c.stage === 'avans' && k && hoursSince(k.createdAt, nowMs) >= 120 && hoursSince(k.createdAt, nowMs) < 30 * 24) {
      const toClientOk = await toClient('advanceReminder', k.id, c, { ...vars, suma: fmtEur(k.advance), link: vars.link && `${vars.link}?tab=plati` });
      await toBoss(
        'advanceBoss',
        k.id,
        l.id,
        `Avans neplătit: ${l.name}`,
        `${l.name} n-a plătit încă avansul de ${fmtEur(k.advance)} (contractul ${k.code}).${toClientOk ? ' I-am trimis o reamintire pe email.' : ' N-are email, deci trebuie sunat clientul.'}\nTelefon: ${l.phone}${fiche(c, 'oferta')}`
      );
    }

    // 4. Planificarea necompletată: cu 30 și apoi cu 10 zile înainte.
    if (s.planningReminder && ev && ev.status === 'confirmat' && ev.date && !ev.qSavedAt && ev.contractId) {
      const d = daysTo(ev.date, today);
      const step = d >= 1 && d <= 10 ? 10 : d > 10 && d <= 30 ? 30 : 0;
      if (step) await toClient('planningReminder', `${ev.id}:${step}`, c, { ...vars, zile: plural(d, 'zi', 'zile'), link: vars.link && `${vars.link}?tab=planificare` });
    }

    // 6. Mulțumim, la 2 zile după (până la o săptămână, dacă serverul a stat oprit).
    if (s.thanks && ev && ['confirmat', 'terminat'].includes(ev.status) && ev.contractId && ev.date) {
      const d = daysTo(ev.date, today);
      if (d <= -2 && d >= -7) {
        const recenzie = s.reviewUrl ? `Dacă ți-a plăcut, ne-ar ajuta mult o recenzie pe Google:\n${s.reviewUrl}\n` : '';
        await toClient('thanks', ev.id, c, { ...vars, recenzie });
      }
    }
  }

  // 5. Ziua dinainte: fiecare om de la eveniment primește detaliile.
  if (s.teamDayBefore) {
    const company = await getCompany();
    const tomorrow = new Date(Date.parse(today) + DAY).toISOString().slice(0, 10);
    const members = Object.fromEntries((await getMembers({ withRemoved: true })).map((m) => [m.slug, m]));
    for (const c of clients) {
      const ev = c.event;
      if (!ev || ev.status !== 'confirmat' || ev.date !== tomorrow) continue;
      for (const slug of ev.crew) {
        const m = members[slug];
        if (!m || m.removed || !isEmail(m.email)) continue;
        if (!(await claim(db, 'teamDayBefore', `${ev.id}:${ev.date}:${slug}`, null))) continue;
        const hours = [ev.arriveTime && `ajungeți la ${ev.arriveTime}`, ev.startTime && `muzica începe la ${ev.startTime}`].filter(Boolean).join(', ');
        const text = [
          `Salut, ${firstName(m.name)}! Mâine e ${ev.title}.`,
          '',
          hours && `Ore: ${hours}.`,
          (ev.location || ev.address) && `Unde: ${[ev.location, ev.address].filter(Boolean).join(', ')}.`,
          ev.clientName && `Contact: ${ev.clientName}${ev.clientPhone ? `, ${ev.clientPhone}` : ''}.`,
          site && `\nFișa evenimentului: ${site}/echipa/evenimente/${ev.id}`,
          '',
          'Sound Masters',
          company.phone,
        ]
          .filter((x) => x !== null && x !== undefined && x !== false && x !== '')
          .join('\n');
        await queueMail({ to: m.email, subject: `Mâine: ${ev.title}`, text, kind: 'auto.teamDayBefore' });
        sent.push(`teamDayBefore:${ev.id}:${slug}`);
      }
    }
  }
  return { sent };
}
