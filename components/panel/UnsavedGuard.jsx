'use client';

import { useCallback, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useConfirm } from './Confirm';

// Formularele care au schimbări nesalvate. Fiecare se trece singur aici, cu useUnsaved(dirty), eventual cu un nume.
const open = new Map();
export const hasUnsaved = (name) => (name ? [...open.values()].includes(name) : open.size > 0);

export function useUnsaved(dirty, name = '') {
  useEffect(() => {
    if (!dirty) return;
    const me = Symbol('formular');
    open.set(me, name);
    return () => void open.delete(me);
  }, [dirty, name]);
}

// Se poate pleca? Dacă e ceva nesalvat, întreabă întâi.
export function useMayLeave() {
  const confirm = useConfirm();
  return useCallback(async () => {
    if (!hasUnsaved()) return true;
    const go = await confirm({
      title: 'Pleci fără să salvezi?',
      body: <p>Ce ai schimbat pe pagina asta se pierde.</p>,
      confirmLabel: 'Plec',
      cancelLabel: 'Rămân aici',
      danger: true,
    });
    if (go) open.clear();
    return go;
  }, [confirm]);
}

// Păzește toate ieșirile dintr-o pagină cu schimbări nesalvate: alt link, altă filă, închiderea browserului.
export default function UnsavedGuard() {
  const router = useRouter();
  const mayLeave = useMayLeave();

  useEffect(() => {
    const onLeave = (e) => hasUnsaved() && e.preventDefault();
    const onClick = async (e) => {
      if (!hasUnsaved() || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = e.target.closest?.('a[href]');
      if (!a || a.target === '_blank' || a.origin !== window.location.origin) return;
      e.preventDefault();
      e.stopPropagation();
      if (await mayLeave()) router.push(a.pathname + a.search + a.hash);
    };
    window.addEventListener('beforeunload', onLeave);
    window.addEventListener('click', onClick, true);
    return () => {
      window.removeEventListener('beforeunload', onLeave);
      window.removeEventListener('click', onClick, true);
    };
  }, [mayLeave, router]);

  return null;
}
