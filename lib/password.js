// Parole: scrypt din Node, fără pachete în plus. Folosit și de scripts/set-password.mjs.
import crypto from 'node:crypto';

export const MIN_PASSWORD = 8;

export function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return `scrypt$${salt}$${hash}`;
}

export function verifyPassword(password, stored) {
  const [algo, salt, hash] = String(stored || '').split('$');
  if (algo !== 'scrypt' || !salt || !hash) return false;
  const test = crypto.scryptSync(String(password), salt, 64);
  const ref = Buffer.from(hash, 'hex');
  return ref.length === test.length && crypto.timingSafeEqual(ref, test);
}

// Zonele protejate și unde le stă parola în baza de date.
export const ZONES = {
  team: { setting: 'password.team', label: 'echipă', maxAge: 60 * 60 * 24 * 30 }, // 30 de zile
  boss: { setting: 'password.boss', label: 'boss', maxAge: 60 * 60 * 12 }, // 12 ore
};
