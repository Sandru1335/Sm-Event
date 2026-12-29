'use client';

import { useEffect, useRef, useState } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';

// Căutarea: rezultatele vin cât scrii, fără să apeși Enter. Termenul stă în adresă (?q=), deci merge și Înapoi.
export default function SearchBox({ value, label }) {
  const router = useRouter();
  const path = usePathname();
  const params = useSearchParams();
  const [q, setQ] = useState(value);
  const sent = useRef(value);

  useEffect(() => {
    if (q.trim() === sent.current) return;
    const t = setTimeout(() => {
      sent.current = q.trim();
      const p = new URLSearchParams(params);
      if (sent.current) p.set('q', sent.current);
      else p.delete('q');
      router.replace(p.size ? `${path}?${p}` : path, { scroll: false });
    }, 300);
    return () => clearTimeout(t);
  }, [q, params, path, router]);

  return (
    <div className="adm-search field" role="search">
      <input type="search" value={q} maxLength={60} onChange={(e) => setQ(e.target.value)} placeholder={label} aria-label={label} />
    </div>
  );
}
