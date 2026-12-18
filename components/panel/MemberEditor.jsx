'use client';

import { useState } from 'react';
import MediaField from './MediaField';

const LINKS = [
  ['instagram', 'Instagram'],
  ['tiktok', 'TikTok'],
  ['soundcloud', 'SoundCloud'],
  ['mixcloud', 'Mixcloud'],
  ['youtube', 'YouTube'],
];

// Profilul unui membru: ce apare pe site la „Meet the team” și emailul pentru invitațiile din calendar.
export default function MemberEditor({ member: initial }) {
  const [m, setM] = useState(initial);
  const [form, setForm] = useState({
    tagline: initial.tagline,
    bio: initial.bio,
    email: initial.email || '',
    links: { ...initial.links },
    mixes: (initial.mixes || []).join('\n'),
  });
  const [status, setStatus] = useState({ state: 'idle', text: '' });
  const isDj = m.role === 'dj';
  const query = `target=member&slug=${m.slug}`;

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const setLink = (k) => (e) => setForm((f) => ({ ...f, links: { ...f.links, [k]: e.target.value } }));

  async function save(e) {
    e.preventDefault();
    setStatus({ state: 'saving', text: '' });
    try {
      const res = await fetch(`/api/team/members/${m.slug}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      const j = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(j.error || 'Nu s-a putut salva.');
      setM(j.member);
      setForm((f) => ({ ...f, email: j.member.email || '', links: { ...j.member.links }, mixes: (j.member.mixes || []).join('\n') }));
      setStatus({ state: 'ok', text: 'Salvat. Apare pe site imediat.' });
    } catch (err) {
      setStatus({ state: 'error', text: err.message });
    }
  }

  return (
    <div className="adm-stack">
      <form className="adm-card" onSubmit={save}>
        <h2 className="adm-h2">Profil</h2>
        <div className="adm-grid">
          <label className="field field--wide">
            <span>O frază despre tine (apare sub nume)</span>
            <input value={form.tagline} onChange={set('tagline')} maxLength={140} placeholder="ex. Seturi care nu lasă pe nimeni pe scaun." />
          </label>
          <label className="field field--wide">
            <span>
              Descriere <em className="adm-count">{form.bio.length}/900</em>
            </span>
            <textarea value={form.bio} onChange={set('bio')} maxLength={900} rows={5} placeholder="Unde cânți și ce fel de seri îți plac." />
          </label>
          {isDj && (
            <label className="field field--wide">
              <span>Mixuri (câte un link pe rând, maxim 6: SoundCloud, Mixcloud sau YouTube). Apar sub numele tău, pe site.</span>
              <textarea value={form.mixes} onChange={set('mixes')} rows={3} placeholder="https://soundcloud.com/numele-tau/mix-vara-2026" />
            </label>
          )}
          <label className="field field--wide">
            <span>Emailul tău (nu apare pe site; aici primești invitațiile pentru evenimente)</span>
            <input type="email" value={form.email} onChange={set('email')} maxLength={120} placeholder="nume@gmail.com" />
          </label>
          {LINKS.map(([k, label]) => (
            <label className="field" key={k}>
              <span>{label}</span>
              <input value={form.links[k]} onChange={setLink(k)} inputMode="url" placeholder={`link ${label}`} />
            </label>
          ))}
        </div>
        <div className="adm-row adm-row--end">
          {status.text && (
            <p className={status.state === 'error' ? 'adm-error' : 'adm-ok'} role="status">
              {status.text}
            </p>
          )}
          <button className="btn" type="submit" disabled={status.state === 'saving'}>
            {status.state === 'saving' ? 'Se salvează…' : 'Salvează profilul'}
          </button>
        </div>
      </form>

      <section className="adm-card">
        <h2 className="adm-h2">Poză și video</h2>
        <p className="adm-muted adm-small adm-lead">
          Pe site apare video-ul, dacă există. Altfel apare poza. Cel mai bine arată filmările și pozele verticale (ca pe telefon).
        </p>
        <MediaField
          label="Poză"
          field="photo"
          query={query}
          value={m.photo}
          help="JPG sau PNG, maxim 20 MB. O micșorăm automat."
          onChange={(v) => setM((x) => ({ ...x, ...v }))}
        />
        <MediaField
          label="Video"
          field="video"
          query={query}
          value={m.video}
          poster={m.poster || m.photo}
          help="MP4 sau MOV, de preferat 5 până la 15 secunde, fără sunet (pe site rulează pe mut)."
          onChange={(v) => setM((x) => ({ ...x, ...v }))}
        />
      </section>
    </div>
  );
}
