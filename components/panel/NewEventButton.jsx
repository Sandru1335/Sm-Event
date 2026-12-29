'use client';

import HeadForm from './HeadForm';
import NewEventForm from './NewEventForm';

// Capul paginii Evenimente: „+ Eveniment nou” deschide formularul scurt, apoi te duce în detaliile evenimentului,
// unde completezi restul. Cu data pusă, apare și în calendar.
export default function NewEventButton({ title, members, schedule }) {
  return <HeadForm title={title} button="+ Eveniment nou" formTitle="Eveniment nou" form={(close) => <NewEventForm members={members} schedule={schedule} onCancel={close} />} />;
}
