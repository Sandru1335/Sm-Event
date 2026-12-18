'use client';

// Câmpul de locație cu sugestii din Google Maps (Places API (New)), după cum scrii.
// Fără NEXT_PUBLIC_GOOGLE_MAPS_API_KEY, sau dacă Google nu răspunde, rămâne un câmp de text obișnuit.
// Ce scrii de mână se păstrează: sugestia doar completează.
//
//   fillAddress="address" → la alegere, pune adresa completă și în câmpul `address` din același formular.

import { useEffect, useId, useRef, useState } from 'react';

const KEY = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY || '';
// Timișoara: sugestiile din apropiere vin primele, dar merge oriunde în țară.
const NEAR = { center: { lat: 45.7537, lng: 21.2257 }, radius: 50000 };

let loader = null;
function loadPlaces() {
  if (loader) return loader;
  loader = new Promise((resolve, reject) => {
    if (window.google?.maps?.importLibrary) return resolve();
    window.__smMapsReady = () => resolve();
    const s = document.createElement('script');
    s.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(KEY)}&loading=async&libraries=places&language=ro&region=RO&callback=__smMapsReady`;
    s.async = true;
    s.onerror = () => reject(new Error('maps'));
    document.head.appendChild(s);
  })
    .then(() => window.google.maps.importLibrary('places'))
    .catch((err) => {
      loader = null;
      throw err;
    });
  return loader;
}

// „Hotel Continental, Timișoara” pentru un loc cu nume, adresa scurtă pentru o stradă.
function label(place) {
  const name = place.displayName || '';
  const addr = place.formattedAddress || '';
  if (name && !addr.startsWith(name)) {
    // Ultima parte fără cifre la început, fără codul poștal și fără țară: orașul.
    const city = addr
      .split(',')
      .map((s) => s.replace(/\b\d{6}\b/g, '').trim())
      .filter((s) => s && !/^\d/.test(s) && !/^(România|Romania)$/.test(s))
      .slice(-1)[0];
    return city && city !== name ? `${name}, ${city}` : name;
  }
  return addr.replace(/,\s*(România|Romania)$/, '');
}

export default function LocationInput({ name = 'location', defaultValue = '', maxLength = 160, placeholder, fillAddress, label: text = 'Locație', disabled }) {
  const id = useId();
  const input = useRef(null);
  const places = useRef(null);
  const session = useRef(null);
  const timer = useRef(null);
  const asked = useRef('');
  const [list, setList] = useState([]);
  const [active, setActive] = useState(-1);
  const open = list.length > 0;

  useEffect(() => () => clearTimeout(timer.current), []);

  const close = () => {
    setList([]);
    setActive(-1);
  };

  const search = (q) => {
    clearTimeout(timer.current);
    if (!KEY || q.trim().length < 3) return close();
    timer.current = setTimeout(async () => {
      try {
        places.current ||= await loadPlaces();
        const { AutocompleteSuggestion, AutocompleteSessionToken } = places.current;
        session.current ||= new AutocompleteSessionToken();
        asked.current = q;
        const { suggestions } = await AutocompleteSuggestion.fetchAutocompleteSuggestions({
          input: q,
          sessionToken: session.current,
          locationBias: NEAR,
          includedRegionCodes: ['ro'],
          language: 'ro',
          region: 'ro',
        });
        if (asked.current !== q) return;
        setList(suggestions.map((s) => s.placePrediction).filter(Boolean).slice(0, 5));
        setActive(-1);
      } catch {
        close();
      }
    }, 250);
  };

  const pick = async (p) => {
    close();
    const el = input.current;
    el.value = p.text?.text || el.value;
    try {
      const place = p.toPlace();
      await place.fetchFields({ fields: ['displayName', 'formattedAddress'] });
      el.value = label(place).slice(0, maxLength);
      const addr = fillAddress && el.form?.elements.namedItem(fillAddress);
      if (addr && place.formattedAddress) addr.value = place.formattedAddress.replace(/,\s*(România|Romania)$/, '');
    } catch {}
    session.current = null;
    el.focus();
  };

  const onKey = (e) => {
    if (!open) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      const d = e.key === 'ArrowDown' ? 1 : -1;
      setActive((a) => {
        const n = a + d;
        return n < -1 ? list.length - 1 : n >= list.length ? -1 : n;
      });
    } else if (e.key === 'Enter' && active >= 0) {
      e.preventDefault();
      pick(list[active]);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      close();
    }
  };

  return (
    <div className="field loc">
      <label htmlFor={id}>
        <span>{text}</span>
      </label>
      <input
        ref={input}
        id={id}
        name={name}
        defaultValue={defaultValue}
        maxLength={maxLength}
        placeholder={placeholder}
        disabled={disabled}
        autoComplete="off"
        role={KEY ? 'combobox' : undefined}
        aria-expanded={KEY ? open : undefined}
        aria-controls={KEY ? `${id}-list` : undefined}
        aria-autocomplete={KEY ? 'list' : undefined}
        aria-activedescendant={active >= 0 ? `${id}-o${active}` : undefined}
        onChange={(e) => search(e.target.value)}
        onKeyDown={onKey}
        onBlur={() => setTimeout(close, 150)}
      />
      {open && (
        <ul className="loc__list" id={`${id}-list`} role="listbox">
          {list.map((p, i) => (
            <li
              key={p.placeId}
              id={`${id}-o${i}`}
              role="option"
              aria-selected={i === active}
              className="loc__opt"
              onMouseDown={(e) => {
                e.preventDefault();
                pick(p);
              }}
            >
              <strong>{p.mainText?.text || p.text?.text}</strong>
              {p.secondaryText?.text && <span>{p.secondaryText.text}</span>}
            </li>
          ))}
          <li className="loc__by" aria-hidden="true">
            Sugestii Google Maps
          </li>
        </ul>
      )}
    </div>
  );
}
