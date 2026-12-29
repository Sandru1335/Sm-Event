'use client';

import { useRef, useState } from 'react';

// Urcă o poză sau un video și arată progresul.
// `query` = al cui e fișierul (ex. "target=member&slug=raul"), `field` = photo | video.

function upload(query, file, onProgress) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', `/api/team/upload?${query}`);
    xhr.setRequestHeader('Content-Type', file.type);
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress(e.loaded / e.total);
    xhr.onload = () => {
      let body = {};
      try {
        body = JSON.parse(xhr.responseText);
      } catch {}
      if (xhr.status >= 200 && xhr.status < 300) resolve(body);
      else reject(new Error(body.error || `Eroare ${xhr.status}`));
    };
    xhr.onerror = () => reject(new Error('Conexiunea s-a întrerupt. Încearcă din nou.'));
    xhr.send(file);
  });
}

// Pe Vercel fișierele merg direct în Vercel Blob (vezi lib/uploads.js). Serverul spune o dată dacă e cazul.
let blobMode = null;
const usesBlob = () =>
  (blobMode ??= fetch('/api/team/upload/blob')
    .then((r) => r.json())
    .then((j) => Boolean(j.on))
    .catch(() => false));

const EXT = { 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp', 'image/avif': '.avif', 'video/mp4': '.mp4', 'video/quicktime': '.mov', 'video/webm': '.webm' };

// Poza micșorată la 1600 px, ca JPEG, chiar în browser (pe Vercel nu o micșorează serverul).
async function shrink(file) {
  try {
    const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' });
    const scale = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
    const c = document.createElement('canvas');
    c.width = Math.round(bmp.width * scale);
    c.height = Math.round(bmp.height * scale);
    c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
    const blob = await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.82));
    return blob ? new File([blob], 'poza.jpg', { type: 'image/jpeg' }) : file;
  } catch {
    return file;
  }
}

async function uploadBlob(query, file, onProgress) {
  const params = new URLSearchParams(query);
  if (params.get('field') !== 'video') file = await shrink(file);
  const { upload: put } = await import('@vercel/blob/client');
  const name = `media/${params.get('slug')}-${params.get('field')}-${Date.now().toString(36)}${EXT[file.type] || ''}`;
  const blob = await put(name, file, {
    access: 'public',
    handleUploadUrl: '/api/team/upload/blob',
    clientPayload: JSON.stringify({ query }),
    contentType: file.type,
    multipart: file.size > 20 * 1024 * 1024,
    onUploadProgress: (p) => onProgress(p.percentage / 100),
  });
  const res = await fetch(`/api/team/upload?${query}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ url: blob.url, size: file.size }),
  });
  const j = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(j.error || `Eroare ${res.status}`);
  return j;
}

const send = async (query, file, onProgress) => ((await usesBlob()) ? uploadBlob(query, file, onProgress) : upload(query, file, onProgress));

// Prima imagine din video, pentru previzualizare (când serverul nu are ffmpeg).
function capturePoster(file) {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const v = document.createElement('video');
    let finished = false;
    const done = (blob) => {
      if (finished) return;
      finished = true;
      URL.revokeObjectURL(url);
      resolve(blob);
    };
    v.muted = true;
    v.playsInline = true;
    v.preload = 'auto';
    v.addEventListener('loadeddata', () => (v.currentTime = Math.min(0.5, (v.duration || 1) / 2)), { once: true });
    v.addEventListener(
      'seeked',
      () => {
        const scale = Math.min(1, 1280 / Math.max(v.videoWidth, v.videoHeight));
        const c = document.createElement('canvas');
        c.width = Math.round(v.videoWidth * scale);
        c.height = Math.round(v.videoHeight * scale);
        if (!c.width || !c.height) return done(null);
        c.getContext('2d').drawImage(v, 0, 0, c.width, c.height);
        c.toBlob(done, 'image/jpeg', 0.82);
      },
      { once: true }
    );
    v.addEventListener('error', () => done(null), { once: true });
    setTimeout(() => done(null), 8000);
    v.src = url;
  });
}

// `original`: filmarea cu care vine site-ul, deci n-ai ce să pui înapoi.
export default function MediaField({ label, field, query, value, poster, onChange, removeLabel = 'Scoate', original = false, help }) {
  const kind = field === 'video' ? 'video' : 'image';
  const input = useRef(null);
  const [progress, setProgress] = useState(null);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  async function onFile(e) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setError('');
    setMessage('');
    setProgress(0);
    try {
      const res = await send(`${query}&field=${field}`, file, setProgress);
      setProgress(null);
      let values = { ...res };
      if (kind === 'video' && !res.poster) {
        setMessage('Generez imaginea de previzualizare…');
        const blob = await capturePoster(file);
        if (blob) {
          const p = await send(`${query}&field=poster`, new File([blob], 'poster.jpg', { type: 'image/jpeg' }), () => {});
          values.poster = p.poster;
        }
      }
      onChange(values);
      setMessage(['Salvat. Apare pe site imediat.', ...(res.notes || [])].join(' '));
    } catch (err) {
      setProgress(null);
      setError(err.message);
    }
  }

  async function onRemove() {
    setError('');
    setMessage('');
    const res = await fetch(`/api/team/upload?${query}&field=${field}`, { method: 'DELETE' });
    const j = await res.json().catch(() => ({}));
    if (!res.ok) return setError(j.error || 'Nu s-a putut scoate.');
    onChange(j);
    setMessage('Scos.');
  }

  const accept = kind === 'video' ? 'video/mp4,video/quicktime,video/webm' : 'image/jpeg,image/png,image/webp,image/avif';

  return (
    <div className="adm-media">
      <div className={`adm-media__preview adm-media__preview--${kind}`}>
        {value ? (
          kind === 'video' ? (
            <video key={value} src={value} poster={poster || undefined} muted loop playsInline controls preload="metadata" />
          ) : (
            <img src={value} alt="" />
          )
        ) : (
          <span className="adm-muted">{kind === 'video' ? 'Nicio filmare' : 'Nicio poză'}</span>
        )}
      </div>
      <div className="adm-media__side">
        <p className="adm-media__label">{label}</p>
        {help && <p className="adm-muted adm-small">{help}</p>}
        <div className="adm-row">
          <button type="button" className="btn btn--small btn--ghost" onClick={() => input.current?.click()} disabled={progress !== null}>
            {value ? 'Schimbă' : 'Urcă'} {kind === 'video' ? 'filmarea' : 'poza'}
          </button>
          {value && !original && (
            <button type="button" className="adm-link" onClick={onRemove} disabled={progress !== null}>
              {removeLabel}
            </button>
          )}
        </div>
        <input ref={input} type="file" accept={accept} hidden onChange={onFile} />
        {progress !== null && (
          <div className="adm-progress" role="progressbar" aria-valuenow={Math.round(progress * 100)} aria-valuemin={0} aria-valuemax={100}>
            <span style={{ width: `${Math.round(progress * 100)}%` }} />
            <em>{progress < 1 ? `Se urcă… ${Math.round(progress * 100)}%` : 'Se procesează…'}</em>
          </div>
        )}
        {message && <p className="adm-ok adm-small">{message}</p>}
        {error && (
          <p className="adm-error adm-small" role="alert">
            {error}
          </p>
        )}
      </div>
    </div>
  );
}
