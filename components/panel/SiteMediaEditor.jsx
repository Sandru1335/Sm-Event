'use client';

import { useState } from 'react';
import MediaField from './MediaField';

export default function SiteMediaEditor({ media: initial }) {
  const [media, setMedia] = useState(initial);
  const update = (key) => (v) => setMedia((m) => ({ ...m, [key]: { ...m[key], ...v } }));

  return (
    <div className="adm-stack">
      <section className="adm-card">
        <h2 className="adm-h2">Început de pagină</h2>
        <MediaField
          label="Video hero"
          field="video"
          query="target=site&slug=hero"
          value={media.hero.video}
          poster={media.hero.poster}
          removeLabel="Revino la original"
          help="Rulează pe mut, în buclă. Ideal 5 până la 10 secunde, filmat vertical."
          onChange={update('hero')}
        />
      </section>
      <section className="adm-card">
        <h2 className="adm-h2">Showreel</h2>
        <MediaField
          label="Video showreel"
          field="video"
          query="target=site&slug=showreel"
          value={media.showreel.video}
          poster={media.showreel.poster}
          removeLabel="Revino la original"
          help="Cu sunet. Vizitatorii îl pornesc de pe site. Ideal sub 40 de secunde."
          onChange={update('showreel')}
        />
      </section>
    </div>
  );
}
