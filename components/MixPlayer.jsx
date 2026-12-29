'use client';

import { useState } from 'react';
import Icon from './Icon';

// Playerul se încarcă doar după click: pagina rămâne rapidă, iar SoundCloud, Mixcloud sau YouTube nu pun cookie-uri până nu apeși play.
export default function MixPlayer({ mix, title }) {
  const [on, setOn] = useState(false);
  if (on) {
    return (
      <div className={`mix mix--${mix.provider} is-on`}>
        <iframe
          src={mix.embed}
          title={title}
          loading="lazy"
          allow="autoplay; encrypted-media; picture-in-picture"
          allowFullScreen
          style={mix.height ? { height: mix.height } : undefined}
        />
      </div>
    );
  }
  return (
    <div className={`mix mix--${mix.provider}`}>
      <button type="button" className="mix__play" onClick={() => setOn(true)}>
        <span className="mix__icon">
          <Icon name="play" />
        </span>
        <span>
          <strong>{title}</strong>
          <span className="mix__src">{mix.label}</span>
        </span>
      </button>
    </div>
  );
}
