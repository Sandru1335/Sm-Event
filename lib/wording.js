// Cum îi vorbim clientului în mesaje. Fișier fără server.
import { fmtDay } from './dates.js';

// „Maria Ionescu” → „Maria”, „Prof. Alexandrina Popa” → „Alexandrina”, „SC Nokia SRL” → „Nokia”.
const TITLE = /^(s\.?c|dl|d-l|dna|d-na|domnul|doamna|prof|dr|ing|av)\.?$/i;
export function firstName(name) {
  const words = String(name || '').trim().split(/\s+/).filter(Boolean);
  return words.find((w) => !TITLE.test(w) && !w.endsWith('.')) || words[0] || '';
}

// Merge în orice frază: „avansul pentru …”, „până la …”, „la …”. Titlul din calendar îl scriem noi, pentru noi, și nu se declină.
export const theEvent = (date) => (date ? `evenimentul din ${fmtDay(date)}` : 'evenimentul tău');
