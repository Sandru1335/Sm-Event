'use client';

import { useEffect, useRef } from 'react';
import { gsap, MQ } from '@/lib/gsap';
import { statement } from '@/lib/content';

// Ce facem: secțiunea rămâne pe ecran, iar DJ, Sunet și Lumini intră pe rând, ca pe o scenă.
// Un fascicul de lumină trece prin spate și își schimbă culoarea la fiecare cuvânt.
// Pe telefon, cu animațiile reduse sau fără JavaScript, cele trei rânduri stau unul sub altul.
export default function Statement() {
  const root = useRef(null);

  useEffect(() => {
    const mm = gsap.matchMedia();
    mm.add(
      MQ.desktop,
      () => {
        // Cuvintele stau unul peste altul doar cât rulează animația. Fără JavaScript rămân unul sub altul.
        root.current.classList.add('what--pinned');
        const words = gsap.utils.toArray('.what__item', root.current);
        const beams = ['rgba(109, 76, 255, 0.55)', 'rgba(255, 46, 59, 0.5)', 'rgba(255, 196, 77, 0.45)'];
        gsap.set(words, { autoAlpha: 0 });
        gsap.set('.what__word', { yPercent: 105 });
        const tl = gsap.timeline({
          defaults: { ease: 'power3.inOut' },
          scrollTrigger: { trigger: root.current, start: 'top top', end: `+=${words.length * 90}%`, scrub: 0.7, pin: true },
        });
        words.forEach((el, i) => {
          const at = i * 2;
          tl.set(el, { autoAlpha: 1 }, at)
            .to(el.querySelector('.what__word'), { yPercent: 0, duration: 1 }, at)
            .fromTo(el.querySelectorAll('.what__line, .what__points'), { autoAlpha: 0, y: 24 }, { autoAlpha: 1, y: 0, duration: 0.7, stagger: 0.1 }, at + 0.35)
            .to('.what__beam', { '--beam': beams[i], rotate: -18 + i * 18, duration: 1 }, at)
            .to('.what__count b', { textContent: i + 1, snap: { textContent: 1 }, duration: 0.01 }, at);
          if (i < words.length - 1) {
            tl.to(el.querySelector('.what__word'), { yPercent: -105, duration: 1 }, at + 1.6).to(el.querySelectorAll('.what__line, .what__points'), { autoAlpha: 0, duration: 0.5 }, at + 1.6).set(el, { autoAlpha: 0 }, at + 2.6);
          }
        });
        tl.fromTo('.what__outro', { autoAlpha: 0, y: 20 }, { autoAlpha: 1, y: 0, duration: 0.8 }, words.length * 2 - 1.2).to({}, { duration: 0.6 });
        return () => root.current?.classList.remove('what--pinned');
      },
      root
    );
    mm.add(
      `${MQ.motion} and (max-width: 899px)`,
      () => {
        gsap.utils.toArray('.what__item', root.current).forEach((el) => {
          gsap.from(el, { opacity: 0, y: 40, duration: 0.9, ease: 'expo.out', scrollTrigger: { trigger: el, start: 'top 85%' } });
        });
      },
      root
    );
    return () => mm.revert();
  }, []);

  return (
    <section className="what" id="ce-facem" ref={root} aria-label={statement.kicker}>
      <div className="what__beam" aria-hidden="true" />
      <p className="what__kicker">
        {statement.kicker}
        <span className="what__count" aria-hidden="true">
          <b>1</b> / {statement.items.length}
        </span>
      </p>
      <ul className="what__stage">
        {statement.items.map((it) => (
          <li className="what__item" key={it.word}>
            <span className="what__mask">
              <span className="what__word">{it.word}</span>
            </span>
            <p className="what__line">{it.line}</p>
            <ul className="what__points">
              {it.points.map((p) => (
                <li key={p}>{p}</li>
              ))}
            </ul>
          </li>
        ))}
      </ul>
      <p className="what__outro">{statement.outro}</p>
    </section>
  );
}
