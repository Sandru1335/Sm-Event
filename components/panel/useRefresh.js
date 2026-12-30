'use client';

import { useCallback, useEffect } from 'react';
import { useRouter } from 'next/navigation';

// Când a fost desenată pe server pagina de pe ecran. O scrie rama panoului (PanelShell), la fiecare citire.
let drawn = 0;
export function DrawnAt({ at }) {
  useEffect(() => {
    drawn = at;
  }, [at]);
  return null;
}

// Recitește pagina după o salvare. Câteodată Next primește pagina nouă, dar React nu o mai pune pe ecran
// (se vedea la generarea contractului, cam o dată din zece). De aceea verificăm că a ajuns și, dacă nu, mai cerem o dată.
export default function useRefresh() {
  const router = useRouter();
  return useCallback(() => {
    const before = drawn;
    const where = window.location.href;
    let left = 3;
    const check = () => {
      if (drawn !== before || window.location.href !== where || !left--) return;
      router.refresh();
      setTimeout(check, 1500);
    };
    router.refresh();
    setTimeout(check, 900);
  }, [router]);
}
