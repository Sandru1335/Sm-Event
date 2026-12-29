'use client';

import { useState } from 'react';

// Numărul de invitați: butoanele (și săgețile de pe tastatură) merg din 10 în 10; poți scrie orice număr.
export default function GuestsInput({ name = 'guests', defaultValue }) {
  const [v, setV] = useState(defaultValue ?? '');
  const bump = (dir) =>
    setV((x) => {
      const n = Number(x) || 0;
      const next = dir > 0 ? Math.floor(n / 10) * 10 + 10 : Math.ceil(n / 10) * 10 - 10;
      return next > 0 ? next : '';
    });
  return (
    <div className="adm-stepper">
      <input
        name={name}
        type="text"
        inputMode="numeric"
        pattern="[0-9]*"
        maxLength={6}
        value={v}
        onChange={(e) => setV(e.target.value.replace(/\D/g, ''))}
        onKeyDown={(e) => {
          if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
          e.preventDefault();
          bump(e.key === 'ArrowUp' ? 1 : -1);
        }}
      />
      <button type="button" onClick={() => bump(-1)} aria-label="Cu 10 mai puțini">
        −
      </button>
      <button type="button" onClick={() => bump(1)} aria-label="Cu 10 mai mulți">
        +
      </button>
    </div>
  );
}
