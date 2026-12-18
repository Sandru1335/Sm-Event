'use client';

import { useState } from 'react';

// Lista fixă de pregătire (prelungitoare, bandă, lanterne...). Aceeași la fiecare eveniment, din Setări → Seara.
export default function PrepList({ eventId, items, initial, readOnly }) {
  const [done, setDone] = useState(initial || {});
  const [error, setError] = useState('');

  async function toggle(item, value) {
    setDone((d) => ({ ...d, [item]: value }));
    setError('');
    const res = await fetch(`/api/team/events/${eventId}/prep`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ item, done: value }) });
    const j = await res.json().catch(() => ({}));
    if (!res.ok) {
      setDone((d) => ({ ...d, [item]: !value }));
      setError(j.error || 'Nu s-a putut salva.');
    } else setDone(j.prep);
  }

  const count = items.filter((i) => done[i]).length;
  return (
    <div>
      <p className="adm-muted adm-small">
        {count} din {items.length} pregătite
      </p>
      <ul className="adm-prep">
        {items.map((i) => (
          <li key={i}>
            <label className="adm-check">
              <input type="checkbox" checked={Boolean(done[i])} disabled={readOnly} onChange={(e) => toggle(i, e.target.checked)} />
              {i}
            </label>
          </li>
        ))}
      </ul>
      {error && <p className="adm-error adm-small">{error}</p>}
    </div>
  );
}
