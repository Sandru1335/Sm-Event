'use client';

import { useState } from 'react';
import { api } from '@/lib/api';

// Lista fixă de pregătire (prelungitoare, bandă, lanterne...). Aceeași la fiecare eveniment, din Setări, la Seara.
// Fiecare bifă se salvează pe loc.
export default function PrepList({ eventId, items, initial, readOnly }) {
  const [done, setDone] = useState(initial || {});
  const [error, setError] = useState('');

  async function toggle(item, value) {
    setDone((d) => ({ ...d, [item]: value }));
    setError('');
    const j = await api(`/api/team/events/${eventId}/prep`, 'POST', { item, done: value });
    if (j.error) {
      setDone((d) => ({ ...d, [item]: !value }));
      setError(j.error);
    } else setDone(j.prep);
  }

  if (!items.length) return <p className="adm-muted">Lista e goală. Se completează în Setări, la Seara.</p>;
  return (
    <>
      <p className="adm-muted adm-small">
        {items.filter((i) => done[i]).length} din {items.length} pregătite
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
      {error && (
        <p className="adm-error adm-small" role="alert">
          {error}
        </p>
      )}
    </>
  );
}
