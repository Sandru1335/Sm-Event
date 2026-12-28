// Cum arată un bloc în calendar. Luat de la clinică (src/features/scheduling/colors.ts), pe fundalul închis:
// o umplutură ușoară, textul deschis și o dungă colorată în stânga. Fiecare stare are culoarea ei.

export const STATUS_LOOK = {
  programat: { bg: 'rgba(91,141,239,0.22)', accent: '#5b8def', text: '#e6ecff', label: 'Programat' },
  terminat: { bg: 'rgba(154,151,174,0.16)', accent: '#9a97ae', text: '#c9c6d8', label: 'Terminat' },
  anulat: { bg: 'rgba(255,93,93,0.14)', accent: '#ff5d5d', text: '#ffc2c2', label: 'Anulat' },
};
export const MEETING_LOOK = { bg: 'rgba(255,255,255,0.08)', accent: '#ffffff', text: '#f3f1fa', outline: true, label: 'Întâlnire cu clientul' };
export const PAST_LOOK = { bg: 'rgba(154,151,174,0.12)', accent: '#77748a', text: '#b9b6c8', label: 'A trecut' };

// Ordinea din legendă.
export const LEGEND = [STATUS_LOOK.programat, PAST_LOOK, STATUS_LOOK.anulat, MEETING_LOOK];

export function lookFor(event, now) {
  if (event.meeting) return MEETING_LOOK;
  if (event.status === 'anulat') return STATUS_LOOK.anulat;
  if (event.status === 'terminat' || (event.end && event.end < now)) return PAST_LOOK;
  return STATUS_LOOK.programat;
}

function mix(hex, amount, toward = 255) {
  const raw = hex.replace('#', '');
  if (raw.length !== 6) return hex;
  const n = parseInt(raw, 16);
  const ch = (v) => Math.round(v + (toward - v) * amount);
  const r = ch((n >> 16) & 255);
  const g = ch((n >> 8) & 255);
  const b = ch(n & 255);
  return `#${((r << 16) | (g << 8) | b).toString(16).padStart(6, '0')}`;
}

const alpha = (hex, a) => {
  const n = parseInt(hex.replace('#', ''), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
};

// Săptămâna cu mai mulți oameni: blocul ia culoarea omului; starea se vede în stil (șters = a trecut).
export function personLook(color, event, now) {
  const base = lookFor(event, now);
  if (event.meeting) return base;
  if (base === STATUS_LOOK.anulat) return base;
  if (base === PAST_LOOK) return { bg: alpha(color, 0.1), accent: alpha(color, 0.5), text: '#b9b6c8', label: base.label };
  return { bg: alpha(color, 0.24), accent: color, text: mix(color, 0.75), label: base.label };
}
