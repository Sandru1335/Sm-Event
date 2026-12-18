// Emailurile aplicației. Pleacă printr-o coadă în baza de date: o cerere de pe site nu așteaptă după serverul de email,
// iar un email care n-a plecat se mai încearcă de câteva ori (la următorul email și o dată pe oră).
//
// Setări pe server (fișierul .env sau variabilele hostingului):
//   SMTP_HOST, SMTP_PORT (465), SMTP_USER, SMTP_PASS, MAIL_FROM („Sound Masters <rezervari@…>”)
//   SMTP_SECURE: ssl | starttls (implicit după port)
//   SITE_URL: adresa site-ului, pentru linkurile din emailuri
// Din /boss → Setări: unde ajung notificările și care sunt pornite.

import { getDb, now } from './db.js';
import { sendSmtp } from './smtp.js';

const MAX_ATTEMPTS = 5;

export function mailConfig() {
  const e = process.env;
  const host = e.SMTP_HOST || '';
  const port = Number(e.SMTP_PORT || 465);
  const from = e.MAIL_FROM || e.SMTP_USER || '';
  return {
    configured: Boolean(host && from),
    host,
    port,
    secure: e.SMTP_SECURE || (port === 465 ? 'ssl' : 'starttls'),
    user: e.SMTP_USER || '',
    pass: e.SMTP_PASS || '',
    from,
    rejectUnauthorized: e.SMTP_INSECURE_TLS !== '1',
  };
}

export const siteUrl = () => (process.env.SITE_URL || '').replace(/\/+$/, '');

export const NOTIFY_DEFAULTS = { to: '', newLead: true, clientReceipt: true, accepted: true, questionnaire: true };

export async function getNotifySettings() {
  const db = await getDb();
  const r = await db.get("SELECT value FROM settings WHERE key = 'notify'");
  try {
    return { ...NOTIFY_DEFAULTS, ...(r ? JSON.parse(r.value) : {}) };
  } catch {
    return { ...NOTIFY_DEFAULTS };
  }
}

export async function setNotifySettings(s) {
  const db = await getDb();
  await db.run(
    `INSERT INTO settings (key, value, updated_at) VALUES ('notify', ?, ?)
     ON CONFLICT (key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`,
    [JSON.stringify({ ...NOTIFY_DEFAULTS, ...s }), now()]
  );
}

export const isEmail = (s) => /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(String(s || ''));

// Pune emailul în coadă și pornește trimiterea în fundal. Fără SMTP setat nu face nimic.
export async function queueMail({ to, subject, text, replyTo = '', kind = '' }) {
  if (!mailConfig().configured || !isEmail(to)) return { skipped: true };
  const db = await getDb();
  const row = await db.get(
    "INSERT INTO email_outbox (to_addr, subject, body, reply_to, kind, status, created_at) VALUES (?, ?, ?, ?, ?, 'pending', ?) RETURNING id",
    [to, subject.slice(0, 200), text, isEmail(replyTo) ? replyTo : '', kind, now()]
  );
  kick();
  return { id: Number(row.id) };
}

// Trimiterea rulează o singură dată în paralel. Testele o pot aștepta cu `await processOutbox()`.
const g = globalThis;
export function kick() {
  setImmediate(() => processOutbox().catch((e) => console.error('[email]', e.message)));
}

export async function processOutbox({ send = sendSmtp } = {}) {
  if (g.__smMailBusy) return g.__smMailBusy;
  g.__smMailBusy = (async () => {
    const cfg = mailConfig();
    if (!cfg.configured) return { sent: 0, failed: 0 };
    const db = await getDb();
    const rows = await db.all("SELECT * FROM email_outbox WHERE status = 'pending' AND attempts < ? ORDER BY id LIMIT 20", [MAX_ATTEMPTS]);
    let sent = 0;
    let failed = 0;
    for (const m of rows) {
      try {
        await send(cfg, { from: cfg.from, to: m.to_addr, subject: m.subject, text: m.body, replyTo: m.reply_to });
        await db.run("UPDATE email_outbox SET status = 'sent', attempts = attempts + 1, sent_at = ?, last_error = '' WHERE id = ?", [now(), m.id]);
        sent++;
      } catch (e) {
        const attempts = Number(m.attempts) + 1;
        await db.run('UPDATE email_outbox SET attempts = ?, status = ?, last_error = ? WHERE id = ?', [
          attempts,
          attempts >= MAX_ATTEMPTS ? 'failed' : 'pending',
          String(e.message || e).slice(0, 300),
          m.id,
        ]);
        failed++;
      }
    }
    return { sent, failed };
  })();
  try {
    return await g.__smMailBusy;
  } finally {
    g.__smMailBusy = null;
  }
}

// Trimite direct, fără coadă (butonul „email de test” din Setări).
export async function sendNow({ to, subject, text }) {
  const cfg = mailConfig();
  if (!cfg.configured) return { error: 'Emailul nu e setat pe server.' };
  try {
    await sendSmtp(cfg, { from: cfg.from, to, subject, text });
    return { ok: true };
  } catch (e) {
    return { error: String(e.message || e) };
  }
}

export async function outboxStatus() {
  const db = await getDb();
  const [counts, recent] = await Promise.all([
    db.all('SELECT status, COUNT(*) AS n FROM email_outbox GROUP BY status'),
    db.all('SELECT id, to_addr, subject, status, attempts, last_error, created_at, sent_at FROM email_outbox ORDER BY id DESC LIMIT 8'),
  ]);
  const c = Object.fromEntries(counts.map((r) => [r.status, Number(r.n)]));
  return {
    sent: c.sent || 0,
    pending: c.pending || 0,
    failed: c.failed || 0,
    recent: recent.map((r) => ({
      id: Number(r.id),
      to: r.to_addr,
      subject: r.subject,
      status: r.status,
      attempts: Number(r.attempts),
      error: r.last_error,
      at: r.sent_at || r.created_at,
    })),
  };
}
