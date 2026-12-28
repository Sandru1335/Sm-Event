// Tot ce citește și scrie aplicația în baza de date trece pe aici.
// Fișierele urcate (poze, video) stau pe disc, în data/uploads, sau în Vercel Blob (vezi lib/uploads.js).

import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { getDb, now, DATA_DIR } from './db.js';
import defaults from './defaults.js';

export { DATA_DIR };
export const UPLOAD_DIR = path.join(DATA_DIR, 'uploads');
export const MEDIA_PREFIX = '/media/';

const parse = (s, fallback) => {
  try {
    return s ? JSON.parse(s) : fallback;
  } catch {
    return fallback;
  }
};

const EMPTY_LINKS = { instagram: '', tiktok: '', soundcloud: '', mixcloud: '', youtube: '' };

// ── Echipa ──
function toMember(r) {
  return {
    slug: r.slug,
    name: r.name,
    role: r.role,
    visible: Boolean(Number(r.visible)),
    sort: Number(r.sort),
    tagline: r.tagline,
    bio: r.bio,
    photo: r.photo,
    video: r.video,
    poster: r.poster,
    links: { ...EMPTY_LINKS, ...parse(r.links, {}) },
    mixes: parse(r.mixes, []),
    email: r.email || '',
    removed: Boolean(r.removed_at),
    updatedAt: r.updated_at,
  };
}

// Implicit doar echipa de acum. Cu withRemoved apar și cei scoși, ca evenimentele vechi să le arate numele.
export async function getMembers({ withRemoved = false } = {}) {
  const db = await getDb();
  const where = withRemoved ? '' : 'WHERE removed_at IS NULL ';
  return (await db.all(`SELECT * FROM members ${where}ORDER BY sort, name`)).map(toMember);
}

export async function getMember(slug) {
  const db = await getDb();
  const r = await db.get('SELECT * FROM members WHERE slug = ? AND removed_at IS NULL', [String(slug)]);
  return r ? toMember(r) : null;
}

const slugify = (name) =>
  String(name)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 30) || 'membru';

// Membru nou, adăugat de boss doar cu numele. Restul profilului îl completează omul în zona echipei.
export async function createMember(name) {
  const db = await getDb();
  return db.tx(async (t) => {
    const base = slugify(name);
    let slug = base;
    for (let i = 2; await t.get('SELECT slug FROM members WHERE slug = ?', [slug]); i++) slug = `${base}-${i}`;
    const sort = Number((await t.get('SELECT COALESCE(MAX(sort), 0) AS m FROM members')).m) + 1;
    await t.run(
      `INSERT INTO members (slug, name, role, visible, sort, links, mixes, updated_at) VALUES (?, ?, 'dj', 1, ?, '{}', '[]', ?)`,
      [slug, name, sort, now()]
    );
    return toMember(await t.get('SELECT * FROM members WHERE slug = ?', [slug]));
  });
}

// Scos din echipă: dispare de pe site și din zona echipei. Rândul rămâne, ca evenimentele vechi să-i arate numele.
export async function removeMember(slug) {
  const db = await getDb();
  const r = await db.get('SELECT * FROM members WHERE slug = ? AND removed_at IS NULL', [String(slug)]);
  if (!r) return null;
  await db.run('UPDATE members SET removed_at = ?, visible = 0, updated_at = ? WHERE slug = ?', [now(), now(), r.slug]);
  return toMember(r);
}

// Câmpurile care se pot schimba și coloana lor în baza de date.
const MEMBER_COLUMNS = {
  name: ['name', (v) => v],
  visible: ['visible', (v) => (v ? 1 : 0)],
  tagline: ['tagline', (v) => v],
  bio: ['bio', (v) => v],
  links: ['links', (v) => JSON.stringify(v)],
  mixes: ['mixes', (v) => JSON.stringify(v)],
  email: ['email', (v) => v],
  photo: ['photo', (v) => v],
  video: ['video', (v) => v],
  poster: ['poster', (v) => v],
};

// Întoarce profilul de dinainte și cel de după, sau null dacă nu există.
export async function updateMember(slug, fields) {
  const db = await getDb();
  return db.tx(async (t) => {
    const before = await t.get('SELECT * FROM members WHERE slug = ? AND removed_at IS NULL', [slug]);
    if (!before) return null;
    const sets = [];
    const params = [];
    for (const [key, value] of Object.entries(fields)) {
      const col = MEMBER_COLUMNS[key];
      if (!col || value === undefined) continue;
      sets.push(`${col[0]} = ?`);
      params.push(col[1](value));
    }
    if (sets.length) {
      sets.push('updated_at = ?');
      params.push(now(), slug);
      await t.run(`UPDATE members SET ${sets.join(', ')} WHERE slug = ?`, params);
    }
    const after = await t.get('SELECT * FROM members WHERE slug = ?', [slug]);
    return { before: toMember(before), after: toMember(after) };
  });
}

// ── Video-urile site-ului (hero, showreel) ──
export const SITE_SLOTS = ['hero', 'showreel'];

export async function getSiteMedia() {
  const db = await getDb();
  const media = structuredClone(defaults.media);
  for (const r of await db.all('SELECT slot, video, poster FROM site_media')) media[r.slot] = { video: r.video, poster: r.poster };
  return media;
}

export async function updateSiteMedia(slot, values) {
  if (!SITE_SLOTS.includes(slot)) return null;
  const db = await getDb();
  return db.tx(async (t) => {
    const row = await t.get('SELECT video, poster FROM site_media WHERE slot = ?', [slot]);
    const before = row ? { video: row.video, poster: row.poster } : { ...defaults.media[slot] };
    const after = { ...before, ...values };
    await t.run(
      `INSERT INTO site_media (slot, video, poster, updated_at) VALUES (?, ?, ?, ?)
       ON CONFLICT (slot) DO UPDATE SET video = excluded.video, poster = excluded.poster, updated_at = excluded.updated_at`,
      [slot, after.video, after.poster, now()]
    );
    return { before, after };
  });
}

// ── Site-ul public ──
// Emailul membrilor e doar pentru invitațiile din calendar. Nu apare pe site.
export function publicMember(m) {
  const { email, updatedAt, sort, ...rest } = m;
  return rest;
}

export async function getPublicSite() {
  const [media, members] = await Promise.all([getSiteMedia(), getMembers()]);
  return { media, members: members.filter((m) => m.visible).map(publicMember) };
}

// ── Cereri (de pe site, către boss) ──
export const LEAD_STATUSES = ['nou', 'contactat', 'oferta', 'confirmat', 'pierdut'];

export function toLead(r) {
  return {
    id: Number(r.id),
    createdAt: r.created_at,
    updatedAt: r.updated_at,
    source: r.source,
    name: r.client_name,
    phone: r.phone,
    email: r.email,
    date: r.event_date || '',
    type: r.event_type,
    location: r.location,
    guests: r.guests == null ? null : Number(r.guests),
    message: r.message,
    contactWhen: r.contact_when || '',
    meetMode: r.meet_mode || '',
    meetingAt: r.meeting_at || '',
    portalToken: r.portal_token || '',
    dj: r.dj_slug || '',
    status: r.status,
    notes: r.boss_notes,
  };
}

// Linkul secret al paginii clientului (/client/…). Fără cont și fără parolă, ca linkul ofertei.
export const newPortalToken = () => crypto.randomBytes(18).toString('base64url');

// Fiecare cerere e și un eveniment neconfirmat, ca să apară în Evenimente și în calendar.
export async function addLead(l) {
  const db = await getDb();
  const { insertEvent } = await import('./events.js');
  return db.tx(async (t) => {
    const at = now();
    const row = await t.get(
      `INSERT INTO leads (portal_token, created_at, updated_at, source, client_name, phone, email, event_date, event_type, location, guests, message, dj_slug, contact_when, meet_mode)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) RETURNING id`,
      [newPortalToken(), at, at, l.source || 'site', l.name, l.phone, l.email || '', l.date || null, l.type || '', l.location || '', l.guests ?? null, l.message || '', l.dj || null, l.contactWhen || '', l.meetMode || '']
    );
    const id = Number(row.id);
    await insertEvent(t, {
      leadId: id,
      title: [l.type, l.name].filter(Boolean).join(' · ') || 'Eveniment',
      type: l.type || '',
      date: l.date || null,
      location: l.location || '',
      guests: l.guests ?? null,
      clientName: l.name,
      clientPhone: l.phone || '',
      clientEmail: l.email || '',
      crew: l.dj ? [l.dj] : [],
    });
    return id;
  });
}

export async function getLead(id) {
  const db = await getDb();
  const r = await db.get('SELECT * FROM leads WHERE id = ?', [Number(id)]);
  return r ? toLead(r) : null;
}

export async function getLeads({ status, limit = 200 } = {}) {
  const db = await getDb();
  const rows = LEAD_STATUSES.includes(status)
    ? await db.all('SELECT * FROM leads WHERE status = ? ORDER BY created_at DESC, id DESC LIMIT ?', [status, limit])
    : await db.all('SELECT * FROM leads ORDER BY created_at DESC, id DESC LIMIT ?', [limit]);
  return rows.map(toLead);
}

// Șterge o cerere cu ofertele ei (la cererea clientului). Cererile cu contract rămân: contractul se păstrează pentru contabilitate.
export async function deleteLead(id) {
  const db = await getDb();
  return db.tx(async (t) => {
    const r = await t.get('SELECT id, client_name FROM leads WHERE id = ?', [Number(id)]);
    if (!r) return { error: 'Cererea nu există.', status: 404 };
    if (await t.get('SELECT id FROM contracts WHERE lead_id = ?', [Number(id)])) {
      return { error: 'Cererea are contract. Contractul se păstrează cât cere legea, deci nu se poate șterge de aici.', status: 409 };
    }
    await t.run('DELETE FROM offers WHERE lead_id = ?', [Number(id)]);
    // Evenimentul fișei pleacă odată cu ea (n-are contract, deci n-are bani legați de el).
    for (const e of await t.all('SELECT id FROM events WHERE lead_id = ?', [Number(id)])) {
      for (const table of ['event_notes', 'event_gear', 'event_pay', 'event_depreciation']) await t.run(`DELETE FROM ${table} WHERE event_id = ?`, [Number(e.id)]);
      await t.run('UPDATE expenses SET event_id = NULL WHERE event_id = ?', [Number(e.id)]);
      await t.run('DELETE FROM events WHERE id = ?', [Number(e.id)]);
    }
    await t.run('DELETE FROM leads WHERE id = ?', [Number(id)]);
    return { ok: true, name: r.client_name };
  });
}

// Cererile fără contract mai vechi de 2 ani se șterg singure (vezi pagina de confidențialitate).
export async function purgeOldLeads(nowMs = Date.now()) {
  const db = await getDb();
  const cutoff = new Date(nowMs - 730 * 86400e3).toISOString();
  // Evenimentele confirmate (cu bani și onorarii) rămân, chiar fără contract.
  const rows = await db.all(
    "SELECT id FROM leads WHERE updated_at < ? AND id NOT IN (SELECT lead_id FROM contracts) AND id NOT IN (SELECT lead_id FROM events WHERE state = 'confirmat' AND lead_id IS NOT NULL)",
    [cutoff]
  );
  for (const r of rows) await deleteLead(r.id);
  await db.run('DELETE FROM activity WHERE at < ?', [cutoff]);
  return { deleted: rows.length };
}

// Câmpurile pe care boss-ul le poate schimba pe fișa evenimentului.
const LEAD_COLUMNS = {
  status: 'status',
  notes: 'boss_notes',
  dj: 'dj_slug',
  name: 'client_name',
  phone: 'phone',
  email: 'email',
  date: 'event_date',
  type: 'event_type',
  location: 'location',
  guests: 'guests',
  message: 'message',
  contactWhen: 'contact_when',
  meetingAt: 'meeting_at',
};
const NULLABLE = new Set(['dj', 'date', 'guests', 'meetingAt']);

export async function updateLead(id, fields) {
  const db = await getDb();
  const sets = [];
  const params = [];
  for (const [key, col] of Object.entries(LEAD_COLUMNS)) {
    if (fields[key] === undefined) continue;
    sets.push(`${col} = ?`);
    params.push(NULLABLE.has(key) ? fields[key] || (fields[key] === 0 ? 0 : null) : fields[key]);
  }
  if (!sets.length) return null;
  sets.push('updated_at = ?');
  params.push(now(), Number(id));
  const { changes } = await db.run(`UPDATE leads SET ${sets.join(', ')} WHERE id = ?`, params);
  if (!changes) return null;
  return toLead(await db.get('SELECT * FROM leads WHERE id = ?', [Number(id)]));
}

// Cifrele de pe prima pagină din /boss: doar cererile venite de la clienți, nu evenimentele puse din calendar.
export async function leadStats(today) {
  const db = await getDb();
  const month = today.slice(0, 7);
  const yearAgo = `${Number(today.slice(0, 4)) - 1}-${today.slice(5, 7)}`;
  const [byStatus, byMonth, thisMonth] = await Promise.all([
    db.all("SELECT status, COUNT(*) AS n FROM leads WHERE source <> 'manual' GROUP BY status"),
    db.all("SELECT SUBSTR(created_at, 1, 7) AS month, COUNT(*) AS n FROM leads WHERE source <> 'manual' AND created_at > ? GROUP BY SUBSTR(created_at, 1, 7) ORDER BY month", [yearAgo]),
    db.get("SELECT COUNT(*) AS n FROM leads WHERE source <> 'manual' AND SUBSTR(created_at, 1, 7) = ?", [month]),
  ]);
  const statuses = Object.fromEntries(byStatus.map((r) => [r.status, Number(r.n)]));
  const total = Object.values(statuses).reduce((a, b) => a + b, 0);
  const closed = (statuses.confirmat || 0) + (statuses.pierdut || 0);
  return {
    total,
    thisMonth: Number(thisMonth?.n || 0),
    statuses,
    open: (statuses.nou || 0) + (statuses.contactat || 0) + (statuses.oferta || 0),
    conversion: closed ? Math.round(((statuses.confirmat || 0) / closed) * 100) : null,
    byMonth: byMonth.map((r) => ({ month: r.month, n: Number(r.n) })),
  };
}

// ── Setări (parole etc.) ──
export async function getSetting(key) {
  const db = await getDb();
  const r = await db.get('SELECT value FROM settings WHERE key = ?', [key]);
  return r ? r.value : null;
}

export async function setSetting(key, value) {
  const db = await getDb();
  await db.run(
    `INSERT INTO settings (key, value, updated_at) VALUES (?, ?, ?)
     ON CONFLICT (key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`,
    [key, value, now()]
  );
}

// ── Jurnal: cine a schimbat ce ──
export async function logActivity({ zone, actor, action, target = '', detail = '' }) {
  try {
    const db = await getDb();
    await db.run('INSERT INTO activity (at, zone, actor, action, target, detail) VALUES (?, ?, ?, ?, ?, ?)', [
      now(),
      zone,
      actor || '?',
      action,
      String(target).slice(0, 120),
      String(detail).slice(0, 300),
    ]);
  } catch (err) {
    console.error('[jurnal]', err.message);
  }
}

export async function getActivity(limit = 30) {
  const db = await getDb();
  return db.all('SELECT * FROM activity ORDER BY id DESC LIMIT ?', [limit]);
}

// ── Fișiere urcate ──
export async function removeUpload(url) {
  if (url && /^https:\/\/[\w-]+\.public\.blob\.vercel-storage\.com\//.test(url) && process.env.BLOB_READ_WRITE_TOKEN) {
    try {
      const { del } = await import('@vercel/blob');
      await del(url);
    } catch (err) {
      console.error('[blob]', err.message);
    }
    return;
  }
  if (!url || !url.startsWith(MEDIA_PREFIX)) return;
  const name = path.basename(url);
  await fs.unlink(path.join(UPLOAD_DIR, name)).catch(() => {});
}
