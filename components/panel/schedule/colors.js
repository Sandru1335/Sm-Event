// Cum arată un bloc în calendar: fundalul statusului, scrisul lui și o dungă în stânga. Culoarea spune statusul, nu cine merge:
// gri neconfirmat, verde confirmat, portocaliu când lipsește ceva sau e draft (draftul cu linie întreruptă), roșu anulat.
// Ce a trecut păstrează culoarea, doar mai stinsă.
import { shownStatus, EVENT_STATUS_LABEL } from '@/lib/status';

const look = (key, name, more) => ({ bg: `var(--status-${name}-bg)`, accent: `var(--status-${name})`, text: `var(--status-${name})`, label: EVENT_STATUS_LABEL[key], ...more });

export const STATUS_LOOK = {
  draft: look('draft', 'incomplete', { dashed: true, ring: true }),
  neconfirmat: look('neconfirmat', 'unconfirmed', { text: '#4b5563' }),
  confirmat: look('confirmat', 'confirmed'),
  incomplet: look('incomplet', 'incomplete'),
  terminat: { bg: '#f1f5f2', accent: '#8fb39b', text: '#4b6b55', label: EVENT_STATUS_LABEL.terminat, past: true },
  anulat: look('anulat', 'cancelled'),
};
export const MEETING_LOOK = { bg: 'var(--sm-cyan-soft)', accent: 'var(--sm-cyan)', text: 'var(--sm-cyan-text)', outline: true, ring: true, label: 'Întâlnire' };

// Ordinea din legendă. „Anulat” e lângă, ca buton: arată sau ascunde evenimentele anulate.
export const LEGEND = [STATUS_LOOK.draft, STATUS_LOOK.neconfirmat, STATUS_LOOK.confirmat, STATUS_LOOK.incomplet, STATUS_LOOK.terminat, MEETING_LOOK];

const PAST = Object.fromEntries(
  Object.entries(STATUS_LOOK).map(([k, l]) => [k, { ...l, bg: 'var(--bg-sidebar)', accent: `color-mix(in srgb, ${l.accent} 50%, white)`, text: 'var(--text-secondary)', past: true }]),
);

// Punctul din legendă și din vederea Lună: plin, sau doar conturul (draft, întâlnire).
export const dotStyle = (l) => ({ background: l.ring ? 'transparent' : l.accent, boxShadow: l.ring ? `inset 0 0 0 2px ${l.accent}` : undefined });

export function lookFor(item, now) {
  if (item.meeting) return MEETING_LOOK;
  const key = STATUS_LOOK[item.status] ? shownStatus(item.status, item.missing) : 'neconfirmat';
  if (key !== 'anulat' && key !== 'terminat' && item.end && item.end < now) return PAST[key];
  return STATUS_LOOK[key];
}
