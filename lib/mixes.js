// Mixurile unui DJ: link-uri de SoundCloud, Mixcloud sau YouTube, puse ca player pe pagina lui.
// Merge și în browser (fără module de server).

export const MAX_MIXES = 6;

function youtubeId(u) {
  if (u.hostname === 'youtu.be') return u.pathname.slice(1).split('/')[0];
  if (u.pathname === '/watch') return u.searchParams.get('v') || '';
  const m = u.pathname.match(/^\/(?:live|shorts|embed)\/([^/?]+)/);
  return m ? m[1] : '';
}

// Întoarce { url, provider, label, embed } sau null dacă linkul nu e de la un serviciu cunoscut.
export function parseMix(raw) {
  const s = String(raw || '').trim();
  if (!s) return null;
  let u;
  try {
    u = new URL(/^https?:\/\//i.test(s) ? s : `https://${s}`);
  } catch {
    return null;
  }
  const host = u.hostname.replace(/^(www|m)\./, '');
  if (host === 'soundcloud.com' || host === 'on.soundcloud.com') {
    if (u.pathname.split('/').filter(Boolean).length < (host === 'on.soundcloud.com' ? 1 : 2)) return null;
    const url = `https://${host}${u.pathname}`;
    return {
      url,
      provider: 'soundcloud',
      label: 'SoundCloud',
      embed: `https://w.soundcloud.com/player/?url=${encodeURIComponent(url)}&color=%23ff2e3b&auto_play=true&hide_related=true&show_comments=false&show_reposts=false&visual=false`,
      height: 166,
    };
  }
  if (host === 'mixcloud.com') {
    const parts = u.pathname.split('/').filter(Boolean);
    if (parts.length < 2) return null;
    const path = `/${parts.join('/')}/`;
    return {
      url: `https://www.mixcloud.com${path}`,
      provider: 'mixcloud',
      label: 'Mixcloud',
      embed: `https://player-widget.mixcloud.com/widget/iframe/?hide_cover=1&autoplay=1&light=0&feed=${encodeURIComponent(path)}`,
      height: 120,
    };
  }
  if (host === 'youtube.com' || host === 'youtu.be' || host === 'music.youtube.com') {
    const id = youtubeId(u);
    if (!/^[A-Za-z0-9_-]{6,20}$/.test(id)) return null;
    return {
      url: `https://www.youtube.com/watch?v=${id}`,
      provider: 'youtube',
      label: 'YouTube',
      embed: `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0`,
      height: 0,
    };
  }
  return null;
}
