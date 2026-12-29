'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import Icon from '@/components/Icon';
import useBase from './useBase';
import useSave from './useSave';
import { useConfirm } from './Confirm';

// Cine e în echipă: adaugi sau scoți pe cineva. Numele, poza, textul și mixurile sunt în profilul fiecăruia.
export default function SiteMembers({ members }) {
  const router = useRouter();
  const base = useBase();
  const confirm = useConfirm();
  const [name, setName] = useState('');
  const { state, save } = useSave();

  async function remove(m) {
    const yes = await confirm({
      title: `Scoți ${m.name} din echipă?`,
      body: <p>Profilul dispare de pe site și din aplicație. Evenimentele vechi păstrează numele.</p>,
      confirmLabel: 'Scoate din echipă',
      cancelLabel: 'Rămâne',
      danger: true,
    });
    if (yes && (await save(`/api/boss/members/${m.slug}`, 'DELETE', undefined, ''))) router.refresh();
  }

  async function add(e) {
    e.preventDefault();
    if (!(await save('/api/boss/members', 'POST', { name: name.trim() }, 'Adăugat. Completează și profilul.'))) return;
    setName('');
    router.refresh();
  }

  return (
    <section className="adm-card">
      <h2 className="adm-h2">Echipa</h2>
      <ul className="adm-list adm-list--x">
        {members.map((m) => (
          <li key={m.slug}>
            <Link href={`${base}/membri/${m.slug}`} className="adm-list__link">
              <strong>{m.name}</strong>
              <span className="adm-muted adm-small">{m.missing.length ? `lipsește: ${m.missing.join(', ')}` : 'profil complet'}</span>
              <span className="adm-list__go">Profil</span>
            </Link>
            <button type="button" className="adm-x" disabled={state.busy} onClick={() => remove(m)} aria-label={`Scoate ${m.name} din echipă`} title="Scoate din echipă">
              <Icon name="x" />
            </button>
          </li>
        ))}
      </ul>
      <form className="adm-inline adm-section" onSubmit={add}>
        <label className="field adm-grow">
          <span>Om nou în echipă</span>
          <input value={name} maxLength={40} required onChange={(e) => setName(e.target.value)} placeholder="Numele" />
        </label>
        <button className="btn btn--small btn--ghost" type="submit" disabled={state.busy}>
          Adaugă
        </button>
      </form>
      {(state.error || state.ok) && (
        <p className={`adm-small ${state.error ? 'adm-error' : 'adm-ok'}`} role="status">
          {state.error || state.ok}
        </p>
      )}
    </section>
  );
}
