// Lucruri de făcut după ce răspunsul a plecat: emailul, Google Calendar.
// Pe Vercel funcția îngheață imediat după răspuns, deci un simplu setImmediate se pierde pe drum.
// `after` din Next o ține trează până se termină. În afara unei cereri (sarcinile de fundal, teste) merge direct.

import { after } from 'next/server';

export function later(label, fn) {
  const run = () => Promise.resolve().then(fn).catch((e) => console.error(`[${label}]`, e.message));
  try {
    after(run);
  } catch {
    setImmediate(run);
  }
}
