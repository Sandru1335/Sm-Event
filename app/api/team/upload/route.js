// Urcă o poză sau un video.
//   POST   /api/team/upload?target=member&slug=raul&field=photo|video|poster   (corpul = fișierul), cu parola echipei
//   POST   /api/team/upload?target=site&slug=hero|showreel&field=video|poster, cu parola boss
//   DELETE aceleași query-uri → scoate fișierul (la site revine la cel implicit)
//   PUT    aceleași query-uri, corpul { url } → pe Vercel: fișierul urcat deja în Vercel Blob (vezi lib/uploads.js)
//
// Dacă pe server există ffmpeg, video-urile sunt convertite automat în MP4 H.264 (merg în toate
// browserele) și se generează și imaginea de previzualizare. Pozele sunt micșorate și rotite corect
// cu sharp (vine instalat odată cu Next).

import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFile } from 'node:child_process';
import { Readable, Transform } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import defaults from '@/lib/defaults';
import { UPLOAD_DIR, MEDIA_PREFIX, removeUpload } from '@/lib/store';
import { IMAGE, VIDEO, LIMIT, MB, BLOB_HOST, blobOn, blobPrefix, parseTarget, assign, logUpload } from '@/lib/uploads';
import { json, fail, requireZone } from '@/lib/http';

export const runtime = 'nodejs';
export const maxDuration = 60;

function run(cmd, args, timeout = 280000) {
  return new Promise((resolve, reject) => {
    execFile(cmd, args, { timeout, maxBuffer: 1024 * 1024 }, (err, stdout, stderr) =>
      err ? reject(Object.assign(err, { stderr })) : resolve(stdout)
    );
  });
}

let ffmpegPromise = null;
const hasFfmpeg = () => (ffmpegPromise ??= run('ffmpeg', ['-version'], 5000).then(() => true, () => false));

export async function POST(request) {
  const url = new URL(request.url);
  const t = parseTarget(url.searchParams);
  if (t.error) return fail(t.error);
  const { session, response } = await requireZone(request, t.zone);
  if (response) return response;

  const type = (request.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
  const allowed = t.kind === 'video' ? VIDEO : IMAGE;
  const ext = allowed[type];
  if (!ext) {
    return fail(t.kind === 'video' ? 'Video-ul trebuie să fie MP4, MOV sau WebM.' : 'Poza trebuie să fie JPG, PNG, WebP sau AVIF.');
  }
  if (!request.body) return fail('Fișierul e gol.');
  if (blobOn()) return fail('Pe acest server fișierele se urcă prin Vercel Blob. Reîncarcă pagina.', 409);

  await fs.promises.mkdir(UPLOAD_DIR, { recursive: true });
  const id = `${t.slug}-${t.field}-${Date.now().toString(36)}-${crypto.randomBytes(3).toString('hex')}`;
  const rawPath = path.join(UPLOAD_DIR, `${id}.upload${ext}`);

  // Scrie fișierul pe disc pe măsură ce vine, cu limită de mărime.
  let size = 0;
  const limit = LIMIT[t.kind];
  try {
    await pipeline(
      Readable.fromWeb(request.body),
      new Transform({
        transform(chunk, _enc, cb) {
          size += chunk.length;
          if (size > limit) cb(new Error('TOO_BIG'));
          else cb(null, chunk);
        },
      }),
      fs.createWriteStream(rawPath)
    );
  } catch (err) {
    await fs.promises.unlink(rawPath).catch(() => {});
    if (err.message === 'TOO_BIG') return fail(`Fișierul e prea mare. Maxim ${MB(limit)} MB.`, 413);
    return fail('Fișierul nu s-a urcat complet. Încearcă din nou.');
  }
  if (size === 0) {
    await fs.promises.unlink(rawPath).catch(() => {});
    return fail('Fișierul e gol.');
  }

  const values = {};
  const notes = [];
  let finalName;

  if (t.kind === 'image') {
    finalName = `${id}.jpg`;
    try {
      const sharp = (await import('sharp')).default;
      await sharp(rawPath).rotate().resize({ width: 1600, height: 1600, fit: 'inside', withoutEnlargement: true }).jpeg({ quality: 82, mozjpeg: true }).toFile(path.join(UPLOAD_DIR, finalName));
      await fs.promises.unlink(rawPath).catch(() => {});
    } catch {
      finalName = `${id}${ext}`;
      await fs.promises.rename(rawPath, path.join(UPLOAD_DIR, finalName));
    }
    values[t.field] = MEDIA_PREFIX + finalName;
  } else {
    const keepAudio = t.target === 'site' && t.slug === 'showreel';
    if (await hasFfmpeg()) {
      finalName = `${id}.mp4`;
      const out = path.join(UPLOAD_DIR, finalName);
      const poster = `${id}-poster.jpg`;
      try {
        await run('ffmpeg', [
          '-v', 'error', '-y', '-i', rawPath,
          '-map', '0:v:0', ...(keepAudio ? ['-map', '0:a:0?', '-c:a', 'aac', '-b:a', '128k'] : ['-an']),
          '-vf', "scale='min(1280,iw)':'min(1280,ih)':force_original_aspect_ratio=decrease,scale=trunc(iw/2)*2:trunc(ih/2)*2,fps=30",
          '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '26', '-pix_fmt', 'yuv420p',
          '-movflags', '+faststart', '-map_metadata', '-1', out,
        ]);
        await run('ffmpeg', ['-v', 'error', '-y', '-ss', '0.5', '-i', out, '-frames:v', '1', '-q:v', '4', path.join(UPLOAD_DIR, poster)]).then(
          () => (values.poster = MEDIA_PREFIX + poster),
          () => {}
        );
        await fs.promises.unlink(rawPath).catch(() => {});
      } catch {
        await fs.promises.unlink(out).catch(() => {});
        finalName = `${id}${ext}`;
        await fs.promises.rename(rawPath, path.join(UPLOAD_DIR, finalName));
        notes.push('Conversia automată a eșuat, am păstrat fișierul original.');
      }
    } else {
      finalName = `${id}${ext}`;
      await fs.promises.rename(rawPath, path.join(UPLOAD_DIR, finalName));
      if (size > 40 * 1024 * 1024 || ext === '.mov') {
        notes.push('Pe acest server nu e instalat ffmpeg, așa că video-ul nu a fost comprimat. Pentru încărcare rapidă, folosește clipuri MP4 sub 40 MB.');
      }
    }
    values.video = MEDIA_PREFIX + finalName;
  }

  const result = await assign(t, values);
  if (!result) {
    for (const v of Object.values(values)) await removeUpload(v);
    return fail('Profilul nu există.', 404);
  }
  for (const [k, v] of Object.entries(result.old)) if (v !== values[k]) await removeUpload(v);
  await logUpload(session, t, 'a urcat');

  return json({ ok: true, ...values, notes });
}

export async function DELETE(request) {
  const t = parseTarget(new URL(request.url).searchParams);
  if (t.error) return fail(t.error);
  const { session, response } = await requireZone(request, t.zone);
  if (response) return response;

  const values = {};
  if (t.target === 'site') {
    values[t.field] = defaults.media[t.slug][t.field];
    if (t.field === 'video') values.poster = defaults.media[t.slug].poster;
  } else {
    values[t.field] = '';
    if (t.field === 'video') values.poster = '';
  }
  const result = await assign(t, values);
  if (!result) return fail('Profilul nu există.', 404);
  for (const [k, v] of Object.entries(result.old)) if (v !== values[k]) await removeUpload(v);
  await logUpload(session, t, 'a scos');
  return json({ ok: true, ...values });
}

export async function PUT(request) {
  const t = parseTarget(new URL(request.url).searchParams);
  if (t.error) return fail(t.error);
  const { session, response } = await requireZone(request, t.zone);
  if (response) return response;
  if (!blobOn()) return fail('Vercel Blob nu e pornit pe acest server.', 409);

  const body = await request.json().catch(() => ({}));
  let u;
  try {
    u = new URL(String(body.url || ''));
  } catch {
    return fail('Linkul fișierului e invalid.');
  }
  if (u.protocol !== 'https:' || !BLOB_HOST.test(u.hostname) || !u.pathname.slice(1).startsWith(blobPrefix(t))) {
    return fail('Linkul fișierului e invalid.');
  }
  const values = { [t.field]: u.href };
  const result = await assign(t, values);
  if (!result) {
    await removeUpload(u.href);
    return fail('Profilul nu există.', 404);
  }
  for (const [k, v] of Object.entries(result.old)) if (v !== values[k]) await removeUpload(v);
  await logUpload(session, t, 'a urcat');
  const notes = t.kind === 'video' && Number(body.size) > 40 * 1024 * 1024 ? ['Video-ul nu se comprimă pe server. Pentru încărcare rapidă pe site, folosește clipuri MP4 sub 40 MB.'] : [];
  return json({ ok: true, ...values, notes });
}
