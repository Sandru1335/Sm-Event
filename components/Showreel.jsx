'use client';

import { useEffect, useRef, useState } from 'react';
import { gsap, MQ } from '@/lib/gsap';
import { showreel } from '@/lib/content';
import LazyVideo from './LazyVideo';

// Filmarea pornește fără sunet (așa cer browserele). Când ajungi la ea, un mesaj te invită să pornești sunetul.
// Mesajul stă doar cât filmarea e pe ecran (altfel ar acoperi formularul) și, odată închis, nu mai apare în vizita asta.
export default function Showreel({ media }) {
  const root = useRef(null);
  const video = useRef(null);
  const [sound, setSound] = useState(false);
  const [prompt, setPrompt] = useState(false);
  const [closed, setClosed] = useState(false);

  useEffect(() => {
    const mm = gsap.matchMedia();
    mm.add(
      MQ.motion,
      () => {
        gsap.fromTo(
          '.reel__frame',
          { scale: 0.82, yPercent: 8 },
          { scale: 1, yPercent: 0, ease: 'none', scrollTrigger: { trigger: root.current, start: 'top bottom', end: 'center center', scrub: true } }
        );
        gsap.fromTo('.reel__glow', { opacity: 0 }, { opacity: 1, ease: 'none', scrollTrigger: { trigger: root.current, start: 'top 60%', end: 'center center', scrub: true } });
      },
      root
    );
    return () => mm.revert();
  }, []);

  useEffect(() => {
    let seen = false;
    try {
      seen = sessionStorage.getItem('sm:sound-prompt') === '1';
    } catch {}
    if (seen || closed || !root.current) return;
    const io = new IntersectionObserver(([e]) => setPrompt(e.isIntersecting), { threshold: 0.5 });
    io.observe(root.current.querySelector('.reel__frame'));
    return () => io.disconnect();
  }, [closed]);

  const close = () => {
    setPrompt(false);
    setClosed(true);
    try {
      sessionStorage.setItem('sm:sound-prompt', '1');
    } catch {}
  };

  const setMuted = (muted) => {
    const v = video.current;
    if (!v) return;
    v.muted = muted;
    if (!muted) v.play().catch(() => {});
    setSound(!muted);
  };

  return (
    <section className="reel" ref={root}>
      <div className="reel__glow" aria-hidden="true" />
      <div className="reel__copy">
        <h2 className="reel__heading">{showreel.heading}</h2>
        <p>{showreel.text}</p>
      </div>
      <div className="reel__frame">
        <LazyVideo src={media.showreel.video} poster={media.showreel.poster} ref={video} />
        <button type="button" className="reel__mute" onClick={() => setMuted(sound)} aria-pressed={sound} aria-label={sound ? showreel.soundOff : showreel.soundOn}>
          <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M11 5 6 9H3v6h3l5 4V5z" fill="currentColor" />
            {sound ? <path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13" /> : <path d="m16 9 5 6m0-6-5 6" />}
          </svg>
        </button>
      </div>

      {prompt && !sound && (
        <div className="sound-pop" role="dialog" aria-label={showreel.soundPrompt}>
          <span className="sound-pop__eq" aria-hidden="true">
            <i />
            <i />
            <i />
            <i />
          </span>
          <p>{showreel.soundPrompt}</p>
          <div className="sound-pop__actions">
            <button
              type="button"
              className="btn btn--small"
              onClick={() => {
                setMuted(false);
                close();
              }}
            >
              {showreel.soundOn}
            </button>
            <button type="button" className="sound-pop__later" onClick={close}>
              {showreel.later}
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
