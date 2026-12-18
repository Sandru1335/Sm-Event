'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

// Șterge datele clientului, la cererea lui (GDPR). Al doilea click confirmă. Clienții cu contract nu se pot șterge.
export default function DeleteClient({ leadId }) {
  const router = useRouter();
  const [armed, setArmed] = useState(false);
  const [state, setState] = useState({ busy: false, error: '' });

  async function remove() {
    if (!armed) return setArmed(true);
    setState({ busy: true, error: '' });
    const res = await fetch(`/api/boss/leads/${leadId}`, { method: 'DELETE' });
    const j = await res.json().catch(() => ({}));
    setArmed(false);
    if (!res.ok) return setState({ busy: false, error: j.error || 'Nu s-a putut șterge.' });
    router.push('/boss/clienti');
  }

  return (
    <p className="adm-small">
      <button type="button" className={`adm-link${armed ? ' adm-error' : ''}`} disabled={state.busy} onClick={remove} onBlur={() => setArmed(false)}>
        {armed ? 'Sigur? Se șterg datele clientului și ofertele' : 'Șterge datele clientului'}
      </button>
      {state.error && <span className="adm-error"> {state.error}</span>}
    </p>
  );
}
