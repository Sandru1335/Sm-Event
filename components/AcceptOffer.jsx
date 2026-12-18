'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

// Clientul acceptă oferta: bifează că a citit și își scrie numele. Rămân salvate numele, data și ora.
export default function AcceptOffer({ token, hasTerms, preview }) {
  const router = useRouter();
  const [state, setState] = useState({ busy: false, error: '' });

  async function onSubmit(e) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setState({ busy: true, error: '' });
    try {
      const res = await fetch(`/api/client/${token}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ agree: f.get('agree') === 'on', name: f.get('name') }),
      });
      const j = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(j.error || 'Nu s-a putut trimite. Încearcă din nou.');
      router.push(`/client/${token}?tab=plati`);
      router.refresh();
    } catch (err) {
      setState({ busy: false, error: err.message });
    }
  }

  return (
    <form className="portal__accept no-print" onSubmit={onSubmit}>
      <h2 className="portal__h2">Accepți oferta?</h2>
      <label className="portal__check">
        <input type="checkbox" name="agree" required disabled={preview} />
        <span>Am citit oferta{hasTerms ? ' și termenii' : ''} și sunt de acord.</span>
      </label>
      <label className="field">
        <span>Numele tău complet</span>
        <input name="name" autoComplete="name" required minLength={3} maxLength={120} disabled={preview} />
      </label>
      <div className="portal__acceptRow">
        <button className="btn" type="submit" disabled={state.busy || preview}>
          {state.busy ? 'Se trimite…' : 'Accept oferta'}
        </button>
        {preview && <p className="offer__muted">În previzualizare nu se poate accepta.</p>}
        {state.error && (
          <p className="quest__error" role="alert">
            {state.error}
          </p>
        )}
      </div>
    </form>
  );
}
