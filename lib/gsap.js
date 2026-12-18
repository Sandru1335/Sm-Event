'use client';

import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

if (typeof window !== 'undefined') {
  gsap.registerPlugin(ScrollTrigger);
}

// Animațiile mari (pin, scroll orizontal) rulează doar pe ecrane late
// și doar dacă utilizatorul nu a cerut mai puțină mișcare din sistem.
export const MQ = {
  desktop: '(min-width: 900px) and (prefers-reduced-motion: no-preference)',
  motion: '(prefers-reduced-motion: no-preference)',
};

export { gsap, ScrollTrigger };
