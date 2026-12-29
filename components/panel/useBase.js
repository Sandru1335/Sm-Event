'use client';

import { usePathname } from 'next/navigation';

// Adresa zonei în care ești: /boss sau /echipa.
export default function useBase() {
  return (usePathname() || '').startsWith('/boss') ? '/boss' : '/echipa';
}
