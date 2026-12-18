'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

// Șterge o cheltuială trecută greșit. Al doilea click confirmă.
export default function DeleteExpense({ id }) {
  const router = useRouter();
  const [armed, setArmed] = useState(false);
  const [busy, setBusy] = useState(false);

  async function go() {
    if (!armed) return setArmed(true);
    setBusy(true);
    const res = await fetch(`/api/boss/expenses/${id}`, { method: 'DELETE' });
    setBusy(false);
    setArmed(false);
    if (res.ok) router.refresh();
  }

  return (
    <button type="button" className={`adm-link adm-small${armed ? ' adm-error' : ''}`} disabled={busy} onClick={go} onBlur={() => setArmed(false)}>
      {armed ? 'sigur ștergi?' : 'șterge'}
    </button>
  );
}
