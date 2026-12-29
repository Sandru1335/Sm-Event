// Acces fără conturi: două parole.
//   • parola echipei → zona /echipa (profiluri, evenimente, depozit)
//   • parola boss-ului → zona /boss (cereri, oferte, contracte, evenimente, bani, setări). Nu deschide /echipa.
//
// Fiecare membru al echipei alege din listă cine e, după ce intră, ca să știm cine a schimbat ce.
// Parolele se setează din /boss → Setări, sau pe server cu: npm run set-password -- echipa|boss
// Fără parolă setată: în `npm run dev` se intră fără parolă; pe site-ul publicat zona e închisă.

import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { getDb } from './db.js';
import { DATA_DIR, getSetting, getMember } from './store.js';
import { ZONES, verifyPassword } from './password.js';

export const COOKIE = 'sm_session';
export const isProd = () => process.env.NODE_ENV === 'production';

// ── Cheia cu care se semnează sesiunile ──
let secretPromise = null;
export function getSecret() {
  const env = process.env.SESSION_SECRET || process.env.ADMIN_SECRET;
  if (env) return Promise.resolve(env);
  // Pe Vercel discul nu păstrează nimic, deci cheia trebuie dată în setările proiectului.
  if (process.env.VERCEL) return Promise.reject(new Error('Lipsește SESSION_SECRET în setările proiectului din Vercel.'));
  if (!secretPromise) {
    const file = path.join(DATA_DIR, '.session-secret');
    secretPromise = fs.readFile(file, 'utf8').catch(async () => {
      const s = crypto.randomBytes(32).toString('hex');
      await fs.mkdir(DATA_DIR, { recursive: true });
      await fs.writeFile(file, s, { mode: 0o600 });
      return s;
    });
  }
  return secretPromise;
}

const sign = async (data) => crypto.createHmac('sha256', await getSecret()).update(data).digest('base64url');

// O amprentă scurtă a parolei curente: când parola se schimbă, sesiunile vechi nu mai sunt valabile.
const fingerprint = (hash) => (hash ? crypto.createHash('sha256').update(hash).digest('base64url').slice(0, 12) : 'none');

// Parola din baza de date. Până o setează cineva din /boss → Setări, merge cea de pornire din
// TEAM_PASSWORD_HASH / BOSS_PASSWORD_HASH (amprenta scrypt, nu parola), ca pe un server nou să poți intra.
export async function zonePassword(zone) {
  return (await getSetting(ZONES[zone].setting)) || process.env[`${zone.toUpperCase()}_PASSWORD_HASH`] || null;
}

// ── Sesiunea (cookie semnat) ──
export async function createToken({ zone, actor = '', exp }) {
  const pv = fingerprint(await zonePassword(zone));
  const data = { z: zone, a: actor, pv, exp: exp || Date.now() + ZONES[zone].maxAge * 1000 };
  const payload = Buffer.from(JSON.stringify(data)).toString('base64url');
  return `${payload}.${await sign(payload)}`;
}

export async function sessionFromToken(token) {
  if (!token || typeof token !== 'string' || !token.includes('.')) return null;
  const [payload, sig] = token.split('.');
  const a = Buffer.from(sig || '');
  const b = Buffer.from(await sign(payload));
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  let data;
  try {
    data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
  } catch {
    return null;
  }
  if (!ZONES[data.z] || !data.exp || data.exp < Date.now()) return null;
  if (data.pv !== fingerprint(await zonePassword(data.z))) return null;

  const session = { zone: data.z, exp: data.exp, actor: null, actorName: '' };
  if (data.z === 'boss') {
    session.actor = 'boss';
    session.actorName = 'Boss';
  } else if (data.a) {
    const m = await getMember(data.a);
    if (m) {
      session.actor = m.slug;
      session.actorName = m.name;
    }
  }
  return session;
}

// Fiecare zonă cu parola ei: parola boss-ului nu deschide zona echipei și nici invers.
export function canAccess(session, zone) {
  return Boolean(session) && session.zone === zone;
}

export const isBoss = (session) => session?.zone === 'boss';

export function sessionCookie(token, zone) {
  const parts = [`${COOKIE}=${token}`, 'Path=/', 'HttpOnly', 'SameSite=Lax', `Max-Age=${ZONES[zone].maxAge}`];
  if (isProd()) parts.push('Secure');
  return parts.join('; ');
}

export function clearedCookie() {
  return `${COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${isProd() ? '; Secure' : ''}`;
}

export function cookieFromRequest(request) {
  const header = request.headers.get('cookie') || '';
  for (const part of header.split(';')) {
    const [k, ...v] = part.trim().split('=');
    if (k === COOKIE) return decodeURIComponent(v.join('='));
  }
  return null;
}

// ── Verificarea parolei ──
// Întoarce { ok: true } sau { error, status }.
export async function checkPassword(zone, password) {
  const hash = await zonePassword(zone);
  if (!hash) {
    if (isProd()) {
      return {
        error: `Parola pentru ${ZONES[zone].label} nu e setată. Pe server: npm run set-password -- ${zone === 'team' ? 'echipa' : 'boss'}`,
        status: 403,
      };
    }
    return { ok: true, noPassword: true };
  }
  if (!password || !verifyPassword(password, hash)) return { error: 'Parola nu e corectă.', status: 401 };
  return { ok: true };
}

// ── Limită de încercări greșite ──
// 5 greșeli de pe același IP în 15 minute → blocat 15 minute.
// 50 de greșeli pe aceeași zonă într-o oră (de oriunde) → zona e blocată 10 minute.
// Se numără din jurnal, nu din memorie: pe Vercel pot rula mai multe instanțe deodată, fiecare cu memoria ei.
const WRONG = 'parolă greșită';
const MIN = 60e3;

export function clientIp(request) {
  const fwd = request.headers.get('x-forwarded-for');
  return (fwd && fwd.split(',')[0].trim()) || request.headers.get('x-real-ip') || 'local';
}

// Se notează înainte de verificarea parolei, ca o rafală de cereri să se numere între ele.
// Întoarce { blocked: minute } sau { good() }, de chemat când parola a fost bună.
export async function loginAttempt(zone, ip, t = Date.now()) {
  const db = await getDb();
  const since = (min) => new Date(t - min * MIN).toISOString();
  const { id } = await db.get('INSERT INTO activity (at, zone, actor, action) VALUES (?, ?, ?, ?) RETURNING id', [new Date(t).toISOString(), zone, ip, WRONG]);
  const [mine, all] = await Promise.all([
    db.all('SELECT at FROM activity WHERE action = ? AND zone = ? AND actor = ? AND at > ? AND id < ? ORDER BY id DESC LIMIT 5', [WRONG, zone, ip, since(15), id]),
    db.all('SELECT at FROM activity WHERE action = ? AND zone = ? AND at > ? AND id < ? ORDER BY id DESC LIMIT 50', [WRONG, zone, since(60), id]),
  ]);
  const until = Math.max(mine.length < 5 ? 0 : Date.parse(mine[0].at) + 15 * MIN, all.length < 50 ? 0 : Date.parse(all[0].at) + 10 * MIN);
  if (until > t) {
    await db.run('DELETE FROM activity WHERE id = ?', [id]); // cât e blocat nu se mai numără, deci nu se prelungește
    return { blocked: Math.ceil((until - t) / MIN) };
  }
  return {
    good: async () => {
      await db.run('DELETE FROM activity WHERE id = ?', [id]);
      await db.run('UPDATE activity SET action = ? WHERE action = ? AND zone = ? AND actor = ?', [`${WRONG}, apoi bună`, WRONG, zone, ip]);
    },
  };
}
