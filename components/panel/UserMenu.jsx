'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { baseOf } from '@/lib/base';
import { api } from '@/lib/api';
import { useMayLeave } from './UnsavedGuard';

// Contul: cine ești, schimbi omul (echipa) și ieși. Pe calculator se văd direct, sub meniu.
// Pe telefon stau sub inițiala din colț, împreună cu Setările, ca în bara de jos să rămână doar ce folosești zilnic.
export default function UserMenu({ zone, name }) {
  const router = useRouter();
  const path = usePathname();
  const boss = zone === 'boss';
  const base = baseOf(zone);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState('');
  const mayLeave = useMayLeave();
  const root = useRef(null);

  useEffect(() => setOpen(false), [path]);
  useEffect(() => {
    if (!open) return;
    const away = (e) => !root.current?.contains(e.target) && setOpen(false);
    const esc = (e) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('pointerdown', away);
    document.addEventListener('keydown', esc);
    return () => {
      document.removeEventListener('pointerdown', away);
      document.removeEventListener('keydown', esc);
    };
  }, [open]);

  async function leave() {
    if (!(await mayLeave())) return;
    const r = await api('/api/auth/logout', 'POST');
    if (r.error) return setError('Nu merge internetul, ești încă înăuntru.');
    router.replace(`${base}/intra`);
    router.refresh();
  }

  return (
    <div className="adm-user" ref={root}>
      <button type="button" className="adm-user__btn" aria-expanded={open} aria-label={`Contul: ${name}`} onClick={() => setOpen(!open)}>
        {name.charAt(0)}
      </button>
      <div className={`adm-user__list${open ? ' is-open' : ''}`}>
        {!boss && <span className="adm-user__name">{name}</span>}
        <Link href={`${base}/pachete`} className="adm-user__item adm-user__item--sm">
          Setări
        </Link>
        {!boss && (
          <Link href="/echipa/cine" className="adm-user__item">
            Schimbă omul
          </Link>
        )}
        <button type="button" className="adm-user__item" onClick={leave}>
          Ieși
        </button>
        {error && (
          <span className="adm-error adm-small" role="alert">
            {error}
          </span>
        )}
      </div>
    </div>
  );
}
