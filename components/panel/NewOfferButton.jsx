'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

// Începe o ofertă nouă pentru client și deschide editorul.
export default function NewOfferButton({ leadId, label = 'Fă oferta', className = 'btn btn--small' }) {
  const router = useRouter();
  const [state, setState] = useState({ busy: false, error: '' });

  async function start() {
    setState({ busy: true, error: '' });
    const res = await fetch('/api/boss/offers', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ leadId }) });
    const j = await res.json().catch(() => ({}));
    if (!res.ok) return setState({ busy: false, error: j.error || 'Nu s-a putut face oferta.' });
    router.push(`/boss/oferte/${j.id}`);
  }

  return (
    <>
      <button type="button" className={className} disabled={state.busy} onClick={start}>
        {label}
      </button>
      {state.error && <span className="adm-error adm-small">{state.error}</span>}
    </>
  );
}
