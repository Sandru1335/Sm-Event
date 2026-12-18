'use client';

import { useEffect, useRef } from 'react';
import { gsap, MQ } from '@/lib/gsap';
import { hero } from '@/lib/content';
import LazyVideo from './LazyVideo';

const Letters = ({ text }) =>
  text.split('').map((ch, i) => (
    <span className="hero__char" key={i}>
      {ch}
    </span>
  ));

export default function Hero({ media }) {
  const root = useRef(null);

  useEffect(() => {
    const ctx = gsap.context(() => {
      // Momentul de la încărcare: literele urcă din spatele liniei.
      gsap.from('.hero__char', { yPercent: 110, duration: 1.1, ease: 'expo.out', stagger: 0.035, delay: 0.15 });
      gsap.from('.hero__foot > *', { opacity: 0, y: 16, duration: 0.8, delay: 0.9, stagger: 0.1 });
    }, root);

    // La scroll: video-ul se strânge într-un cadru vertical, ca filmarea de pe telefon,
    // iar cele două cuvinte se despart spre margini.
    const mm = gsap.matchMedia();
    mm.add(
      MQ.desktop,
      () => {
        const frame = () => {
          const vw = window.innerWidth;
          const vh = window.innerHeight;
          const h = vh * 0.74;
          const w = (h * 9) / 16;
          return { x: (vw - w) / 2, y: (vh - h) / 2 };
        };

        gsap
          .timeline({
            defaults: { ease: 'none' },
            scrollTrigger: {
              trigger: root.current,
              start: 'top top',
              end: '+=130%',
              scrub: 0.6,
              pin: true,
              invalidateOnRefresh: true,
            },
          })
          .fromTo(
            '.hero__media',
            { clipPath: 'inset(0px 0px 0px 0px round 0px)' },
            {
              clipPath: () => {
                const { x, y } = frame();
                return `inset(${y}px ${x}px ${y}px ${x}px round 28px)`;
              },
            },
            0
          )
          .fromTo('.hero__media video', { scale: 1.18 }, { scale: 1 }, 0)
          .to('.hero__word--a', { xPercent: -22, yPercent: -30 }, 0)
          .to('.hero__word--b', { xPercent: 22, yPercent: 30 }, 0)
          .to('.hero__shade', { opacity: 0 }, 0)
          .to('.hero__foot', { opacity: 0, y: 30 }, 0);
      },
      root
    );

    return () => {
      mm.revert();
      ctx.revert();
    };
  }, []);

  return (
    <section className="hero" ref={root} id="top">
      <div className="hero__media">
        <LazyVideo src={media.hero.video} poster={media.hero.poster} eager />
        <div className="hero__shade" />
      </div>

      <h1 className="hero__title" aria-label="Sound Masters">
        <span className="hero__word hero__word--a" aria-hidden="true">
          <Letters text="Sound" />
        </span>
        <span className="hero__word hero__word--b" aria-hidden="true">
          <Letters text="Masters" />
        </span>
      </h1>

      <div className="hero__foot">
        <p>{hero.line}</p>
      </div>
    </section>
  );
}
