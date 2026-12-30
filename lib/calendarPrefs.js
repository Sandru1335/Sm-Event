// Ce ține minte calendarul de la o deschidere la alta: vederea, evenimentele anulate, oamenii aleși.
// Stau într-un cookie, nu în localStorage, ca serverul să știe vederea înainte de prima afișare: altfel s-ar vedea întâi alta.
// Fișier fără server.
import { isView } from './calendar.js';

export const prefsCookie = (zone) => `sm_cal_${zone}`;

export function readPrefs(raw) {
  try {
    const p = JSON.parse(raw || '{}');
    return { view: isView(p.view) ? p.view : '', cancelled: p.cancelled === true, people: Array.isArray(p.people) ? p.people.map(String).slice(0, 40) : null };
  } catch {
    return { view: '', cancelled: false, people: null };
  }
}

export function writePrefs(zone, prefs) {
  document.cookie = `${prefsCookie(zone)}=${encodeURIComponent(JSON.stringify(prefs))}; path=/; max-age=31536000; samesite=lax`;
}
