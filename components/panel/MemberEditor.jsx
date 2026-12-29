'use client';

import { useState } from 'react';
import MediaField from './MediaField';
import { useRouter } from 'next/navigation';
import FormFoot from './FormFoot';
import useSave from './useSave';
import { useUnsaved } from './UnsavedGuard';

const LINKS = [
  ['instagram', 'Instagram'],
  ['tiktok', 'TikTok'],
  ['soundcloud', 'SoundCloud'],
  ['mixcloud', 'Mixcloud'],
  ['youtube', 'YouTube'],
];

// Profilul unui membru: ce apare pe site la „Meet the team” și emailul pentru invitațiile din calendar.
export default function MemberEditor({ member: initial }) {
  const router = useRouter();
  const [m, setM] = useState(initial);
  const [form, setForm] = useState({
    name: initial.name,
    tagline: initial.tagline,
    bio: initial.bio,
    email: initial.email || '',
    links: { ...initial.links },
    mixes: (initial.mixes || []).join('\n'),
  });
  const [dirty, setDirty] = useState(false);
  const { state, save: send, clear } = useSave();
  useUnsaved(dirty);
  const isDj = m.role === 'dj';
  const query = `target=member&slug=${m.slug}`;

  const touch = () => (setDirty(true), clear());
  const set = (k) => (e) => (setForm((f) => ({ ...f, [k]: e.target.value })), touch());
  const setLink = (k) => (e) => (setForm((f) => ({ ...f, links: { ...f.links, [k]: e.target.value } })), touch());

  async function save(e) {
    e.preventDefault();
    const j = await send(`/api/team/members/${m.slug}`, 'PATCH', form, 'Salvat. Apare pe site imediat.');
    if (!j) return;
    setM(j.member);
    setForm((f) => ({ ...f, email: j.member.email || '', links: { ...j.member.links }, mixes: (j.member.mixes || []).join('\n') }));
    setDirty(false);
    router.refresh();
  }

  return (
    <div className="adm-split">
      <form className="adm-card" onSubmit={save}>
        <h2 className="adm-h2">Profil</h2>
        <div className="adm-fields">
          <label className="field field--all">
            <span>Nume</span>
            <input value={form.name} onChange={set('name')} maxLength={40} required />
          </label>
          <label className="field field--all">
            <span>O frază despre tine (apare sub nume)</span>
            <input value={form.tagline} onChange={set('tagline')} maxLength={140} placeholder="ex. Seturi care nu lasă pe nimeni pe scaun." />
          </label>
          <label className="field field--all">
            <span>
              Descriere <em className="adm-count">{form.bio.length}/900</em>
            </span>
            <textarea value={form.bio} onChange={set('bio')} maxLength={900} rows={5} placeholder="Unde cânți și ce fel de seri îți plac." />
          </label>
          {isDj && (
            <label className="field field--all">
              <span>Mixuri (câte un link pe rând, cel mult 6, de pe SoundCloud, Mixcloud sau YouTube)</span>
              <textarea value={form.mixes} onChange={set('mixes')} rows={3} placeholder="https://soundcloud.com/numele-tau/mix-vara-2026" />
            </label>
          )}
          <label className="field field--all">
            <span>Email (nu apare pe site, aici ajung invitațiile la evenimente)</span>
            <input type="email" value={form.email} onChange={set('email')} maxLength={120} placeholder="nume@gmail.com" />
          </label>
          {LINKS.map(([k, label]) => (
            <label className="field" key={k}>
              <span>{label}</span>
              <input value={form.links[k]} onChange={setLink(k)} inputMode="url" placeholder="linkul spre profil" />
            </label>
          ))}
        </div>
        <FormFoot state={state} stick />
      </form>

      <section className="adm-card">
        <h2 className="adm-h2">Poză și video</h2>
        <p className="adm-muted adm-small adm-lead">Pe site apare filmarea, dacă există, altfel poza. Arată cel mai bine cele verticale. Se schimbă pe site cum ai urcat fișierul.</p>
        <MediaField label="Poză" field="photo" query={query} value={m.photo} help="JPG sau PNG, maxim 20 MB. O micșorăm automat." onChange={(v) => setM((x) => ({ ...x, ...v }))} />
        <MediaField
          label="Filmare"
          field="video"
          query={query}
          value={m.video}
          poster={m.poster || m.photo}
          help="MP4 sau MOV, de preferat 5 până la 15 secunde. Pe site rulează pe mut."
          onChange={(v) => setM((x) => ({ ...x, ...v }))}
        />
      </section>
    </div>
  );
}
