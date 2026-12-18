'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

// „Cine ești?” după parola echipei. Numele apare în jurnal la ce schimbi.
export default function ActorPicker({ members, current }) {
  const router = useRouter();
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');

  async function pick(slug) {
    setBusy(slug);
    setError('');
    const res = await fetch('/api/auth/actor', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ actor: slug }),
    });
    const j = await res.json().catch(() => ({}));
    if (!res.ok) {
      setBusy('');
      setError(j.error || 'Nu a mers. Încearcă din nou.');
      if (res.status === 401) router.replace('/echipa/intra');
      return;
    }
    router.replace('/echipa');
    router.refresh();
  }

  return (
    <>
      <ul className="adm-pick">
        {members.map((m) => (
          <li key={m.slug}>
            <button type="button" className="adm-member" onClick={() => pick(m.slug)} disabled={Boolean(busy)} aria-current={m.slug === current || undefined}>
              <span className="adm-member__thumb">{m.photo || m.poster ? <img src={m.photo || m.poster} alt="" /> : <span>{m.name.charAt(0)}</span>}</span>
              <span className="adm-member__body">
                <strong>{m.name}</strong>
                <span className="adm-muted">{busy === m.slug ? 'Intră…' : m.role === 'dj' ? 'DJ' : 'Lumini'}</span>
              </span>
            </button>
          </li>
        ))}
      </ul>
      {error && (
        <p className="adm-error" role="alert">
          {error}
        </p>
      )}
    </>
  );
}
