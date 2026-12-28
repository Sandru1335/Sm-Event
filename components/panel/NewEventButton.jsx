'use client';

import { useState } from 'react';
import NewEventForm from './NewEventForm';

// „+ Eveniment nou” din Evenimente: formularul scurt, apoi te duce în detaliile evenimentului,
// unde completezi restul. Cu data pusă, apare și în calendar.
export default function NewEventButton({ members, schedule }) {
  const [open, setOpen] = useState(false);
  if (!open) {
    return (
      <button type="button" className="btn btn--small" onClick={() => setOpen(true)}>
        + Eveniment nou
      </button>
    );
  }
  return (
    <section className="adm-card adm-section adm-newev-card">
      <h2 className="adm-h2">Eveniment nou</h2>
      <NewEventForm members={members} schedule={schedule} onCancel={() => setOpen(false)} />
    </section>
  );
}
