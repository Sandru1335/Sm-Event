'use client';

import { useEffect, useRef } from 'react';
import { gsap, MQ } from '@/lib/gsap';
import { crew } from '@/lib/content';
import { parseMix } from '@/lib/mixes';
import LazyVideo from './LazyVideo';
import MixPlayer from './MixPlayer';

const LINKS = [
  ['instagram', 'Instagram'],
  ['tiktok', 'TikTok'],
  ['soundcloud', 'SoundCloud'],
  ['mixcloud', 'Mixcloud'],
  ['youtube', 'YouTube'],
];

function Frame({ m }) {
  if (m.video) return <LazyVideo src={m.video} poster={m.poster || m.photo} />;
  if (m.photo) return <img src={m.photo} alt={`${m.name}`} loading="lazy" />;
  return (
    <div className="crew__placeholder" aria-hidden="true">
      <span>{m.name.charAt(0)}</span>
    </div>
  );
}

// Tot ce e de știut despre fiecare om din echipă, pe un singur panou: cine e, link-urile și mixurile.
// Cât timp nimeni n-are poză sau filmare, echipa e o listă de citit; cu prima poză devine galeria care trece pe orizontală.
export default function Team({ members }) {
  const gallery = members.some((m) => m.video || m.photo);
  const root = useRef(null);
  const track = useRef(null);

  useEffect(() => {
    if (!gallery) return;
    const mm = gsap.matchMedia();

    // Desktop: secțiunea se fixează și membrii echipei trec pe orizontală.
    mm.add(
      MQ.desktop,
      () => {
        const distance = () => Math.max(0, track.current.scrollWidth - window.innerWidth);

        const tween = gsap.to(track.current, {
          x: () => -distance(),
          ease: 'none',
          scrollTrigger: {
            trigger: root.current,
            start: 'top top',
            end: () => `+=${distance()}`,
            scrub: 0.8,
            pin: true,
            invalidateOnRefresh: true,
          },
        });

        gsap.utils.toArray('.crew__frame', root.current).forEach((el) => {
          gsap.fromTo(
            el,
            { rotate: -4, scale: 0.9 },
            {
              rotate: 0,
              scale: 1,
              ease: 'none',
              scrollTrigger: { trigger: el, containerAnimation: tween, start: 'left right', end: 'center center', scrub: true },
            }
          );
        });
      },
      root
    );

    return () => mm.revert();
  }, [members.length, gallery]);

  return (
    <section className={`crew${gallery ? '' : ' crew--list'}`} id="echipa" ref={root}>
      <div className="crew__track" ref={track}>
        <header className="crew__intro">
          <h2 className="crew__heading">{crew.heading}</h2>
          <p>
            {crew.text}
            {members.some((m) => (m.mixes || []).some(parseMix)) && ` ${crew.mixes}`}
          </p>
        </header>

        {members.map((m) => {
          const links = LINKS.filter(([k]) => m.links?.[k]);
          const mixes = (m.mixes || []).map(parseMix).filter(Boolean);
          return (
            <article className="crew__panel" key={m.slug} id={`dj-${m.slug}`}>
              {gallery && (
                <div className="crew__frame">
                  <Frame m={m} />
                </div>
              )}
              <div className="crew__copy">
                <div>
                  <p className="crew__role">{crew.roles[m.role] || m.role}</p>
                  <h3 className="crew__name">{m.name}</h3>
                </div>
                <div>
                  {m.tagline && <p className="crew__tagline">{m.tagline}</p>}
                  {m.bio && <p className="crew__bio">{m.bio}</p>}

                  {mixes.length > 0 && (
                    <ul className="crew__mixes">
                      {mixes.map((x, i) => (
                        <li key={x.url}>
                          <MixPlayer mix={x} title={mixes.length > 1 ? `Mixul ${i + 1}` : 'Ascultă un mix'} />
                        </li>
                      ))}
                    </ul>
                  )}

                  {links.length > 0 && (
                    <ul className="crew__links">
                      {links.map(([k, label]) => (
                        <li key={k}>
                          <a href={m.links[k]} target="_blank" rel="noopener noreferrer">
                            {label}
                          </a>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
