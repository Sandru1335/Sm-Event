// Contul Google al firmei: evenimentele intră în calendarul principal al firmei, unde se vede tot,
// iar fiecare om din echipă primește invitație pe email. Backup-ul zilnic merge în Drive.
// Fără pachete în plus: OAuth și API-urile Google prin fetch.
//
// Permisiuni cerute (cele mai mici care ajung):
//   calendar.events: pune, schimbă și scoate evenimente în calendarul firmei
//   drive.file: aplicația vede doar fișierele pe care le-a creat ea (folderul de backup)
//
// Setări pe server: GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, SITE_URL (pentru adresa de întoarcere).

import { getDb, now } from './db.js';
import { crewLabel } from './crew.js';
import { seal, open } from './secretbox.js';
import { backupFile } from './backup.js';
import { siteUrl } from './mail.js';

export const SCOPES = [
  'openid',
  'email',
  'https://www.googleapis.com/auth/calendar.events',
  'https://www.googleapis.com/auth/drive.file',
];
const TZ = 'Europe/Bucharest';
const FOLDER_NAME = 'Sound Masters backup';
export const KEEP_BACKUPS = 30;

export const googleConfig = () => ({
  clientId: process.env.GOOGLE_CLIENT_ID || '',
  clientSecret: process.env.GOOGLE_CLIENT_SECRET || '',
  configured: Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET),
});

export const redirectUri = (origin) => `${siteUrl() || origin}/api/boss/google/callback`;

// ── Starea salvată ──
async function readState() {
  const db = await getDb();
  const r = await db.get("SELECT value FROM settings WHERE key = 'google'");
  try {
    return r ? JSON.parse(r.value) : {};
  } catch {
    return {};
  }
}

async function writeState(patch) {
  const db = await getDb();
  const next = patch === null ? {} : { ...(await readState()), ...patch };
  await db.run(
    `INSERT INTO settings (key, value, updated_at) VALUES ('google', ?, ?)
     ON CONFLICT (key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`,
    [JSON.stringify(next), now()]
  );
  return next;
}

// Ce vede boss-ul în Setări (fără token).
export async function googleStatus() {
  const s = await readState();
  return {
    ...googleConfig(),
    clientSecret: undefined,
    connected: Boolean(s.refresh),
    email: s.email || '',
    connectedAt: s.connectedAt || '',
    lastSync: s.lastSync || '',
    lastError: s.lastError || '',
    lastBackup: s.lastBackup || null,
    autoBackup: s.autoBackup !== false,
  };
}

export const setAutoBackup = (on) => writeState({ autoBackup: Boolean(on) });

// ── OAuth ──
export function authUrl(state, origin) {
  const p = new URLSearchParams({
    client_id: googleConfig().clientId,
    redirect_uri: redirectUri(origin),
    response_type: 'code',
    scope: SCOPES.join(' '),
    access_type: 'offline',
    prompt: 'consent',
    include_granted_scopes: 'true',
    state,
  });
  return `https://accounts.google.com/o/oauth2/v2/auth?${p}`;
}

async function tokenRequest(params) {
  const { clientId, clientSecret } = googleConfig();
  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ client_id: clientId, client_secret: clientSecret, ...params }),
  });
  const j = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(j.error_description || j.error || `Google a răspuns ${res.status}`);
    err.code = j.error;
    throw err;
  }
  return j;
}

const emailFromIdToken = (t) => {
  try {
    return JSON.parse(Buffer.from(String(t).split('.')[1], 'base64url').toString('utf8')).email || '';
  } catch {
    return '';
  }
};

export async function finishConnect(code, origin) {
  const j = await tokenRequest({ code, grant_type: 'authorization_code', redirect_uri: redirectUri(origin) });
  if (!j.refresh_token) throw new Error('Google nu a dat acces permanent. Încearcă din nou.');
  const granted = String(j.scope || '').split(' ');
  const missing = SCOPES.slice(2).filter((s) => !granted.includes(s));
  if (missing.length) throw new Error('Nu ai bifat toate permisiunile (calendarul și Drive). Încearcă din nou.');
  g.__smGoogleToken = { token: j.access_token, until: Date.now() + (Number(j.expires_in || 3600) - 60) * 1000 };
  const st = await readState();
  await writeState({
    refresh: await seal(j.refresh_token),
    email: emailFromIdToken(j.id_token),
    connectedAt: now(),
    lastError: '',
    // Contul nou nu vede calendarul și folderul făcute de alt cont.
    ...(st.email && st.email !== emailFromIdToken(j.id_token) ? { folderId: '' } : {}),
  });
}

export async function disconnect() {
  const s = await readState();
  const refresh = s.refresh ? await open(s.refresh) : null;
  if (refresh) {
    await fetch(`https://oauth2.googleapis.com/revoke?token=${encodeURIComponent(refresh)}`, { method: 'POST' }).catch(() => {});
  }
  g.__smGoogleToken = null;
  await writeState({ refresh: '', email: '', connectedAt: '', lastError: '' });
  const db = await getDb();
  await db.run('UPDATE events SET gcal_id = NULL WHERE gcal_id IS NOT NULL');
}

const g = globalThis;
async function accessToken() {
  if (g.__smGoogleToken && g.__smGoogleToken.until > Date.now()) return g.__smGoogleToken.token;
  const s = await readState();
  const refresh = s.refresh ? await open(s.refresh) : null;
  if (!refresh) throw new Error('Google nu e conectat.');
  try {
    const j = await tokenRequest({ refresh_token: refresh, grant_type: 'refresh_token' });
    g.__smGoogleToken = { token: j.access_token, until: Date.now() + (Number(j.expires_in || 3600) - 60) * 1000 };
    return j.access_token;
  } catch (e) {
    if (e.code === 'invalid_grant') {
      await writeState({ refresh: '', lastError: 'Google a retras accesul. Conectează din nou contul.' });
    }
    throw e;
  }
}

async function api(url, { method = 'GET', body, headers = {}, raw = false } = {}) {
  const token = await accessToken();
  const res = await fetch(url, {
    method,
    headers: { Authorization: `Bearer ${token}`, ...(body && !raw ? { 'Content-Type': 'application/json' } : {}), ...headers },
    body: body === undefined ? undefined : raw ? body : JSON.stringify(body),
  });
  if (res.status === 204) return { status: 204, data: null };
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const err = new Error(data?.error?.message || `Google a răspuns ${res.status}`);
    err.status = res.status;
    throw err;
  }
  return { status: res.status, data };
}

// ── Calendar ──
const CAL = 'https://www.googleapis.com/calendar/v3';

// Calendarul principal al contului conectat. Invitațiile pleacă pe email la fiecare schimbare.
const EVENTS = `${CAL}/calendars/primary/events`;
const NOTIFY = 'sendUpdates=all';

const pad = (n) => String(n).padStart(2, '0');
function addMinutes(date, time, minutes) {
  const [y, m, d] = date.split('-').map(Number);
  const [hh, mm] = time.split(':').map(Number);
  const x = new Date(Date.UTC(y, m - 1, d, hh, mm + minutes));
  return { date: x.toISOString().slice(0, 10), time: `${pad(x.getUTCHours())}:${pad(x.getUTCMinutes())}` };
}

// Ce apare în calendar și în invitații. Fără bani.
// people: { slug: { name, email } }. Cine are email în profil primește invitație.
export function calendarBody(e, people, url = '') {
  const crew = crewLabel(e, Object.fromEntries(Object.entries(people).map(([s, p]) => [s, p.name])));
  const desc = [
    crew && `Echipa: ${crew}`,
    e.arriveTime && `Echipa ajunge la ${e.arriveTime}`,
    e.clientName && `Client: ${e.clientName}${e.clientPhone ? `, ${e.clientPhone}` : ''}`,
    url && `\n${url}`,
  ]
    .filter(Boolean)
    .join('\n');
  const body = {
    summary: e.title,
    location: [e.location, e.address].filter(Boolean).join(', '),
    description: desc,
    extendedProperties: { private: { smEventId: String(e.id) } },
    attendees: [...new Set(e.crew.map((s) => people[s]?.email).filter(Boolean))].map((email) => ({ email })),
    guestsCanInviteOthers: false,
  };
  const start = e.arriveTime || e.startTime;
  if (!start) {
    const next = addMinutes(e.date, '00:00', 24 * 60).date;
    body.start = { date: e.date };
    body.end = { date: next };
  } else {
    let end;
    if (e.endTime) {
      const mins = (h) => Number(h.slice(0, 2)) * 60 + Number(h.slice(3));
      const diff = (mins(e.endTime) - mins(start) + 24 * 60) % (24 * 60) || 24 * 60;
      end = addMinutes(e.date, start, diff);
    } else end = addMinutes(e.date, start, 6 * 60);
    body.start = { dateTime: `${e.date}T${start}:00`, timeZone: TZ };
    body.end = { dateTime: `${end.date}T${end.time}:00`, timeZone: TZ };
  }
  return body;
}

async function loadForCalendar(eventId) {
  const db = await getDb();
  const r = await db.get('SELECT * FROM events WHERE id = ?', [Number(eventId)]);
  if (!r) return null;
  const { toEvent } = await import('./events.js');
  return { e: toEvent(r), gcalId: r.gcal_id || '' };
}

async function memberPeople() {
  const db = await getDb();
  return Object.fromEntries((await db.all('SELECT slug, name, email FROM members')).map((m) => [m.slug, { name: m.name, email: m.email || '' }]));
}

// Pune un eveniment confirmat (sau terminat) în calendar, îl actualizează sau îl scoate (neconfirmat, anulat, fără dată, șters).
// Invitațiile pleacă doar pentru evenimentele confirmate.
export async function syncEvent(eventId) {
  const st = await readState();
  if (!st.refresh) return { skipped: true };
  const db = await getDb();
  const x = await loadForCalendar(eventId);
  try {
    if (!x || !['confirmat', 'terminat'].includes(x.e.status) || !x.e.date) {
      if (x?.gcalId) {
        await api(`${EVENTS}/${encodeURIComponent(x.gcalId)}?${NOTIFY}`, { method: 'DELETE' }).catch((err) => {
          if (![404, 410].includes(err.status)) throw err;
        });
        await db.run('UPDATE events SET gcal_id = NULL WHERE id = ?', [Number(eventId)]);
      }
      return { removed: true };
    }
    // Linkul din invitație e fișa echipei: invitații sunt oamenii din echipă.
    const body = calendarBody(x.e, await memberPeople(), siteUrl() ? `${siteUrl()}/echipa/evenimente/${x.e.id}` : '');
    let id = x.gcalId;
    if (id) {
      try {
        await api(`${EVENTS}/${encodeURIComponent(id)}?${NOTIFY}`, { method: 'PUT', body });
      } catch (err) {
        if (![404, 410].includes(err.status)) throw err;
        id = '';
      }
    }
    if (!id) {
      const { data } = await api(`${EVENTS}?${NOTIFY}`, { method: 'POST', body });
      id = data.id;
      await db.run('UPDATE events SET gcal_id = ? WHERE id = ?', [id, Number(eventId)]);
    }
    await writeState({ lastSync: now(), lastError: '' });
    return { id };
  } catch (err) {
    if (err.code !== 'invalid_grant') await writeState({ lastError: `Calendar: ${err.message}`.slice(0, 300) });
    return { error: err.message };
  }
}

// Înainte să se șteargă un eveniment: îl scoate din Google Calendar (invitații primesc anularea).
export async function removeFromCalendar(eventId) {
  const st = await readState();
  if (!st.refresh) return;
  const db = await getDb();
  const r = await db.get('SELECT gcal_id FROM events WHERE id = ?', [Number(eventId)]);
  if (!r?.gcal_id) return;
  await api(`${EVENTS}/${encodeURIComponent(r.gcal_id)}?${NOTIFY}`, { method: 'DELETE' }).catch((err) => {
    if (![404, 410].includes(err.status)) throw err;
  });
}

// Pornește sincronizarea în fundal, după ce s-a salvat evenimentul.
export function queueSync(eventId) {
  if (!eventId) return;
  setImmediate(() => syncEvent(eventId).catch((e) => console.error('[google]', e.message)));
}

// Toate evenimentele de acum 30 de zile încolo (butonul din Setări, sau după conectare).
export async function syncAll(today) {
  const db = await getDb();
  const from = new Date(Date.parse(today) - 30 * 86400e3).toISOString().slice(0, 10);
  const rows = await db.all('SELECT id FROM events WHERE event_date >= ? OR gcal_id IS NOT NULL ORDER BY event_date', [from]);
  let ok = 0;
  let failed = 0;
  for (const r of rows) {
    const res = await syncEvent(r.id);
    if (res.error) failed++;
    else if (!res.skipped) ok++;
    if (res.error && /conectat|retras/i.test(res.error)) break;
  }
  return { ok, failed };
}

// ── Drive: backup ──
const DRIVE = 'https://www.googleapis.com/drive/v3';

async function ensureFolder() {
  const s = await readState();
  if (s.folderId) {
    try {
      const { data } = await api(`${DRIVE}/files/${encodeURIComponent(s.folderId)}?fields=id,trashed`);
      if (!data.trashed) return s.folderId;
    } catch (err) {
      if (err.status !== 404) throw err;
    }
  }
  const { data } = await api(`${DRIVE}/files?fields=id`, { method: 'POST', body: { name: FOLDER_NAME, mimeType: 'application/vnd.google-apps.folder' } });
  await writeState({ folderId: data.id });
  return data.id;
}

export async function backupToDrive() {
  const st = await readState();
  if (!st.refresh) return { error: 'Google nu e conectat.' };
  try {
    const folder = await ensureFolder();
    const file = await backupFile();
    const boundary = `sm${Date.now().toString(36)}`;
    const meta = JSON.stringify({ name: file.name, parents: [folder], mimeType: 'application/gzip' });
    const body = Buffer.concat([
      Buffer.from(`--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${meta}\r\n--${boundary}\r\nContent-Type: application/gzip\r\n\r\n`),
      file.buffer,
      Buffer.from(`\r\n--${boundary}--`),
    ]);
    const { data } = await api('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,size', {
      method: 'POST',
      raw: true,
      body,
      headers: { 'Content-Type': `multipart/related; boundary=${boundary}` },
    });
    // Păstrăm ultimele KEEP_BACKUPS copii.
    const q = encodeURIComponent(`'${folder}' in parents and trashed = false`);
    const { data: list } = await api(`${DRIVE}/files?q=${q}&orderBy=createdTime desc&fields=files(id,name)&pageSize=200`);
    for (const f of (list.files || []).slice(KEEP_BACKUPS)) {
      await api(`${DRIVE}/files/${encodeURIComponent(f.id)}`, { method: 'DELETE' }).catch(() => {});
    }
    const lastBackup = { at: now(), name: data.name, size: file.buffer.length, rows: file.rows };
    await writeState({ lastBackup, lastError: '' });
    return { ok: true, ...lastBackup };
  } catch (err) {
    if (err.code !== 'invalid_grant') await writeState({ lastError: `Backup: ${err.message}`.slice(0, 300) });
    return { error: err.message };
  }
}

// Backup automat: o dată la 24 de ore, dacă e pornit.
export async function backupIfDue() {
  const s = await googleStatus();
  if (!s.connected || !s.autoBackup) return { skipped: true };
  if (s.lastBackup?.at && Date.now() - Date.parse(s.lastBackup.at) < 23 * 3600e3) return { skipped: true };
  return backupToDrive();
}
