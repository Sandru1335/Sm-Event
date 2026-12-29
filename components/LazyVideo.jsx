'use client';

import { forwardRef, useEffect, useRef } from 'react';

// Video care pornește doar când e pe ecran și se oprește când iese.
// Așa nu se descarcă și nu rulează toate clipurile în același timp. Cine a cerut din sistem mai puțină mișcare vede doar poza.
const LazyVideo = forwardRef(function LazyVideo({ src, poster, className, eager = false, ...rest }, forwarded) {
  const local = useRef(null);
  const ref = forwarded || local;

  useEffect(() => {
    const v = ref.current;
    if (!v || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          if (v.preload !== 'auto') v.preload = 'auto';
          const p = v.play();
          if (p) p.catch(() => {});
        } else {
          v.pause();
        }
      },
      { threshold: 0.15 }
    );
    io.observe(v);
    return () => io.disconnect();
  }, [ref, src]);

  if (!src) return null;

  return (
    <video
      key={src}
      ref={ref}
      className={className}
      src={src}
      poster={poster || undefined}
      muted
      loop
      playsInline
      preload={eager ? 'auto' : 'none'}
      aria-hidden="true"
      {...rest}
    />
  );
});

export default LazyVideo;
