'use client';

import { useState } from 'react';
import { api } from '@/lib/api';

const IDLE = { busy: false, error: '', ok: '' };

// Starea unui formular: se salvează, a mers sau de ce nu. `save` întoarce răspunsul, sau null dacă n-a mers.
export default function useSave() {
  const [state, setState] = useState(IDLE);
  async function save(url, method, body, ok = 'Salvat.') {
    setState({ ...IDLE, busy: true });
    const j = await api(url, method, body);
    setState({ ...IDLE, ...(j.error ? { error: j.error } : { ok }) });
    return j.error ? null : j;
  }
  return {
    state,
    save,
    fail: (error) => setState({ ...IDLE, error }),
    done: (ok) => setState({ ...IDLE, ok }),
    clear: () => setState((s) => (s.ok || s.error ? IDLE : s)),
  };
}
