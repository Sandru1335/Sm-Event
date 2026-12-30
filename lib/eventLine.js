// Un eveniment pe un rând, la fel în Listă și în „Săptămâna curentă” de pe Acasă.
import { baseOf } from './base.js';
import { shownStatus } from './status.js';

export function lineOf(c, zone, today) {
  const e = c.event;
  const past = Boolean(e.date && e.date < today);
  return {
    id: e.id,
    title: e.title,
    date: e.date,
    startTime: e.startTime,
    location: e.location,
    address: e.address,
    crew: e.crew,
    status: e.status,
    shown: shownStatus(e.status, c.missing),
    missing: c.missing,
    past,
    formDone: Boolean(e.qSavedAt),
    href: `${baseOf(zone)}/evenimente/${e.id}`,
  };
}
