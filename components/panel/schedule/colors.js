// Cum arată un bloc în calendar: o umplutură ușoară, textul deschis și o dungă colorată în stânga.
// Culoarea spune statusul evenimentului (nu cine merge): verde confirmat, galben neconfirmat, gri terminat, roșu anulat.
// Ce a trecut păstrează culoarea, doar mai stinsă.

export const STATUS_LOOK = {
  confirmat: { bg: 'rgba(62,207,142,0.2)', accent: '#3ecf8e', text: '#d3f8e6', label: 'Confirmat' },
  neconfirmat: { bg: 'rgba(245,185,66,0.2)', accent: '#f5b942', text: '#fdecc8', label: 'Neconfirmat' },
  terminat: { bg: 'rgba(154,151,174,0.16)', accent: '#9a97ae', text: '#d6d3e3', label: 'Terminat' },
  anulat: { bg: 'rgba(255,93,93,0.14)', accent: '#ff5d5d', text: '#ffc2c2', label: 'Anulat' },
};
export const MEETING_LOOK = { bg: 'rgba(255,255,255,0.08)', accent: '#ffffff', text: '#f3f1fa', outline: true, label: 'Întâlnire cu clientul' };

// Ordinea din legendă. „Anulat” e lângă, ca buton: arată sau ascunde evenimentele anulate.
export const LEGEND = [STATUS_LOOK.confirmat, STATUS_LOOK.neconfirmat, STATUS_LOOK.terminat, MEETING_LOOK];

const alpha = (hex, a) => {
  const n = parseInt(hex.replace('#', ''), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
};

const PAST = Object.fromEntries(Object.entries(STATUS_LOOK).map(([k, l]) => [k, { bg: alpha(l.accent, 0.08), accent: alpha(l.accent, 0.5), text: '#b9b6c8', label: l.label, past: true }]));

export function lookFor(item, now) {
  if (item.meeting) return MEETING_LOOK;
  const key = STATUS_LOOK[item.status] ? item.status : 'neconfirmat';
  if (key !== 'anulat' && key !== 'terminat' && item.end && item.end < now) return PAST[key];
  return STATUS_LOOK[key];
}
