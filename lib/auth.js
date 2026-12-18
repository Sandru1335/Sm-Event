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
const PER_IP = { max: 5, window: 15 * 60e3, lock: 15 * 60e3 };
const PER_ZONE = { max: 50, window: 60 * 60e3, lock: 10 * 60e3 };
const attempts = (globalThis.__smLoginAttempts ??= new Map());

export function clientIp(request) {
  const fwd = request.headers.get('x-forwarded-for');
  return (fwd && fwd.split(',')[0].trim()) || request.headers.get('x-real-ip') || 'local';
}

function entry(key, rule, t) {
  let e = attempts.get(key);
  if (!e || (t - e.first > rule.window && !(e.lockedUntil > t))) {
    e = { first: t, count: 0, lockedUntil: 0 };
    attempts.set(key, e);
  }
  return e;
}

// Câte minute mai e blocat (0 = poate încerca).
export function loginBlocked(zone, ip, t = Date.now()) {
  const left = Math.max(entry(`ip:${zone}:${ip}`, PER_IP, t).lockedUntil, entry(`zone:${zone}`, PER_ZONE, t).lockedUntil) - t;
  return left > 0 ? Math.ceil(left / 60e3) : 0;
}

export function loginFailed(zone, ip, t = Date.now()) {
  for (const [key, rule] of [
    [`ip:${zone}:${ip}`, PER_IP],
    [`zone:${zone}`, PER_ZONE],
  ]) {
    const e = entry(key, rule, t);
    e.count += 1;
    if (e.count >= rule.max) e.lockedUntil = t + rule.lock;
  }
}

export function loginSucceeded(zone, ip) {
  attempts.delete(`ip:${zone}:${ip}`);
}
