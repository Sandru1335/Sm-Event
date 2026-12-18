'use client';

import { useEffect, useRef, useState } from 'react';
import { gsap, MQ } from '@/lib/gsap';
import { meet } from '@/lib/content';

// Scopul paginii: „Hai să ne cunoaștem”. Singura secțiune luminoasă de pe site.
// La scroll lumina se aprinde din centru și umple secțiunea, apoi titlul și câmpurile urcă pe rând.
// Fără JavaScript sau cu animațiile reduse, secțiunea e direct luminată.
export default function Contact() {
  const root = useRef(null);
  const [state, setState] = useState('idle'); // idle | sending | sent | error
  const [error, setError] = useState('');

  useEffect(() => {
    const mm = gsap.matchMedia();
    mm.add(
      MQ.motion,
      () => {
        // Lumina și culoarea textului merg împreună: cât e întuneric, textul e deschis.
        gsap
          .timeline({ scrollTrigger: { trigger: root.current, start: 'top 85%', end: 'top 15%', scrub: 0.6 } })
          .fromTo('.meet__light', { clipPath: 'circle(6% at 50% 55%)' }, { clipPath: 'circle(75% at 50% 55%)', ease: 'none' }, 0)
          .fromTo(root.current, { '--meet-ink': '#f3f1fa' }, { '--meet-ink': '#14060a', ease: 'power2.in' }, 0);
        gsap.from('.meet__word', {
          yPercent: 110,
          duration: 1,
          ease: 'expo.out',
          stagger: 0.08,
          scrollTrigger: { trigger: root.current, start: 'top 35%' },
        });
        gsap.from('.meet__lead, .meet .field, .meet .btn, .meet .form__note', {
          y: 28,
          opacity: 0,
          duration: 0.8,
          ease: 'power3.out',
          stagger: 0.07,
          delay: 0.25,
          scrollTrigger: { trigger: root.current, start: 'top 35%' },
        });
      },
      root
    );
    return () => mm.revert();
  }, []);

  async function onSubmit(e) {
    e.preventDefault();
    setState('sending');
    setError('');
    const form = e.currentTarget;
    try {
      const res = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(Object.fromEntries(new FormData(form))),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || 'Mesajul nu a putut fi trimis.');
      setState('sent');
      form.reset();
    } catch (err) {
      setError(`${err.message} Încearcă din nou peste câteva minute.`);
      setState('error');
    }
  }

  const words = meet.heading.split(' ');

  return (
    <section className="meet" id="cunoastem" ref={root}>
      <div className="meet__light" aria-hidden="true">
        <span className="meet__beam meet__beam--a" />
        <span className="meet__beam meet__beam--b" />
        <span className="meet__beam meet__beam--c" />
      </div>

      <div className="meet__inner">
        <h2 className="meet__title" aria-label={meet.heading}>
          {words.map((w, i) => (
            <span className="meet__mask" key={i} aria-hidden="true">
              <span className="meet__word">{w}</span>
            </span>
          ))}
        </h2>
        <p className="meet__lead">{meet.text}</p>

        {state === 'sent' ? (
          <div className="meet__done" role="status">
            <p className="meet__done-title">{meet.sent}</p>
            <button type="button" className="meet__again" onClick={() => setState('idle')}>
              Trimite încă un mesaj
            </button>
          </div>
        ) : (
          <form className="meet__form" onSubmit={onSubmit}>
            <label className="field">
              <span>Nume</span>
              <input name="name" required autoComplete="name" maxLength={80} />
            </label>
            <label className="field">
              <span>Telefon</span>
              <input name="phone" type="tel" required autoComplete="tel" inputMode="tel" maxLength={30} />
            </label>
            <label className="field">
              <span>Email (opțional)</span>
              <input name="email" type="email" autoComplete="email" maxLength={120} />
            </label>
            <label className="field">
              <span>Când te putem suna (opțional)</span>
              <input name="contactWhen" maxLength={120} placeholder="ex. după 18:00" />
            </label>
            <label className="field--trap" aria-hidden="true">
              Website
              <input name="website" tabIndex={-1} autoComplete="off" />
            </label>

            <button className="btn meet__submit" type="submit" disabled={state === 'sending'}>
              {state === 'sending' ? 'Se trimite…' : meet.cta}
            </button>
            <p className="form__note">
              Folosim datele doar ca să te sunăm. Detalii în <a href="/confidentialitate">politica de confidențialitate</a>.
            </p>
            <p className="form__status" role="status" aria-live="polite">
              {state === 'error' && error}
            </p>
          </form>
        )}
      </div>
    </section>
  );
}
