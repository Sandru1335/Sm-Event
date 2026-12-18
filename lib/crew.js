// Echipa la un eveniment: cine merge și cine e deja prins în ziua aleasă.
// Fișier fără server: îl folosesc și formularele din browser.

// „Raul, Ana”
export const crewLabel = (e, names) => e.crew.map((s) => names[s] || s).join(', ');

// Cine e prins într-o zi: { slug: 'nu poate (concediu)' | 'la Nuntă · Maria' }. Fără evenimentul de față.
export function busyOn(schedule, day, exceptEventId = null) {
  const busy = {};
  if (!day || !schedule) return busy;
  for (const o of schedule.daysOff) if (o.day === day) busy[o.slug] = o.note ? `nu poate (${o.note})` : 'nu poate în ziua asta';
  for (const e of schedule.events) {
    if (e.date !== day || e.id === exceptEventId) continue;
    for (const s of e.crew) busy[s] ||= `e la ${e.title}`;
  }
  return busy;
}
