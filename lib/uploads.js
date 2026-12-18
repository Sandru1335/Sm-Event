// Ce e comun la urcarea pozelor și video-urilor, pe disc (local) sau în Vercel Blob (pe Vercel).
//
// Pe Vercel discul se șterge la fiecare pornire, iar o cerere poate avea cel mult 4,5 MB.
// Când e setat BLOB_READ_WRITE_TOKEN, browserul urcă fișierul direct în Vercel Blob
// (app/api/team/upload/blob), apoi trimite linkul la /api/team/upload (PUT), care îl pune în profil.

import { SITE_SLOTS, updateMember, updateSiteMedia, logActivity } from './store.js';

export const IMAGE = { 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp', 'image/avif': '.avif' };
export const VIDEO = { 'video/mp4': '.mp4', 'video/quicktime': '.mov', 'video/webm': '.webm' };
export const LIMIT = { image: 20 * 1024 * 1024, video: 400 * 1024 * 1024 };
export const MB = (n) => Math.round(n / 1024 / 1024);

export const blobOn = () => Boolean(process.env.BLOB_READ_WRITE_TOKEN);
export const BLOB_HOST = /\.public\.blob\.vercel-storage\.com$/;

// target=member&slug=raul&field=photo → ce se urcă, unde și cine are voie.
export function parseTarget(params) {
  const target = params.get('target');
  const slug = params.get('slug') || '';
  const field = params.get('field');
  if (target === 'member') {
    if (!['photo', 'video', 'poster'].includes(field)) return { error: 'Câmp necunoscut.' };
  } else if (target === 'site') {
    if (!SITE_SLOTS.includes(slug) || !['video', 'poster'].includes(field)) return { error: 'Câmp necunoscut.' };
  } else {
    return { error: 'Destinație necunoscută.' };
  }
  if (!/^[\w-]{1,40}$/.test(slug)) return { error: 'Profil necunoscut.' };
  return { target, slug, field, kind: field === 'video' ? 'video' : 'image', zone: target === 'site' ? 'boss' : 'team' };
}

// Numele fișierului în Blob începe mereu așa; PUT acceptă doar linkuri care se potrivesc.
export const blobPrefix = (t) => `media/${t.slug}-${t.field}-`;

// Pune noul fișier în profil / site și întoarce valorile vechi (ca să le ștergem).
export async function assign(t, values) {
  const res = t.target === 'member' ? await updateMember(t.slug, values) : await updateSiteMedia(t.slug, values);
  if (!res) return null;
  return { old: Object.fromEntries(Object.keys(values).map((k) => [k, res.before[k]])) };
}

const WHAT = { photo: 'poza', video: 'video-ul', poster: 'imaginea video-ului' };
export function logUpload(session, t, action) {
  if (t.field === 'poster') return;
  return logActivity({
    zone: session.zone,
    actor: session.actorName,
    action: `${action} ${WHAT[t.field]}`,
    target: t.target === 'member' ? t.slug : `site: ${t.slug}`,
  });
}
