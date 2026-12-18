'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

// Intrarea cu parolă pentru /echipa sau /boss.
export default function PasswordForm({ zone, noPassword }) {
  const router = useRouter();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function onSubmit(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    const password = new FormData(e.currentTarget).get('password');
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ zone, password }),
      });
      const j = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(j.error || 'Nu ai putut intra.');
      router.replace(j.needActor ? '/echipa/cine' : zone === 'boss' ? '/boss' : '/echipa');
      router.refresh();
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <form className="adm-form" onSubmit={onSubmit}>
      {/* Câmp ascuns pentru managerele de parole, ca să știe pentru ce zonă e parola. */}
      <input type="text" name="username" value={zone === 'boss' ? 'boss' : 'echipa'} autoComplete="username" readOnly hidden />
      <label className="field">
        <span>Parolă</span>
        <input name="password" type="password" autoComplete="current-password" autoFocus required={!noPassword} />
      </label>
      {error && (
        <p className="adm-error" role="alert">
          {error}
        </p>
      )}
      <button className="btn" type="submit" disabled={busy}>
        {busy ? 'Se verifică…' : 'Intră'}
      </button>
    </form>
  );
}
