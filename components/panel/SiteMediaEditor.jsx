'use client';

import { useState } from 'react';
import MediaField from './MediaField';

const SLOTS = [
  ['hero', 'La începutul paginii', 'Rulează pe mut, în buclă. Merge bine un clip vertical de 5 până la 10 secunde.'],
  ['showreel', 'O seară cu noi', 'Are sunet, pe care vizitatorul îl pornește singur. Merge bine sub 40 de secunde.'],
];

// Cele două filmări de pe prima pagină. Se schimbă pe loc, cum ai urcat fișierul.
export default function SiteMediaEditor({ media: initial }) {
  const [media, setMedia] = useState(initial);
  return (
    <section className="adm-card">
      <h2 className="adm-h2">Filmările de pe prima pagină</h2>
      {SLOTS.map(([key, label, help]) => (
        <MediaField
          key={key}
          label={label}
          field="video"
          query={`target=site&slug=${key}`}
          value={media[key].video}
          poster={media[key].poster}
          original={media[key].video?.startsWith('/videos/')}
          removeLabel="Pune înapoi filmarea de la început"
          help={help}
          onChange={(v) => setMedia((m) => ({ ...m, [key]: { ...m[key], ...v } }))}
        />
      ))}
    </section>
  );
}
