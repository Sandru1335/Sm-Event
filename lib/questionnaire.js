// Restul planificării, după programul și muzica serii (care stau în planul pe momente, lib/plan.js):
// locația și cine ne răspunde în ziua evenimentului.
// Aceeași listă de câmpuri e folosită de pagina clientului, de pagina evenimentului și de fișa A4.

export const Q_SECTIONS = [
  {
    title: 'Locația',
    fields: [
      { key: 'address', label: 'Adresa exactă', type: 'text' },
      { key: 'setupFrom', label: 'De la ce oră putem intra să montăm', type: 'time' },
      { key: 'access', label: 'Acces în sală', type: 'textarea', hint: 'Etaj, lift, scări, unde parcăm duba.' },
      { key: 'venueContact', label: 'Persoana de contact de la locație (nume și telefon)', type: 'text' },
    ],
  },
  {
    title: 'În ziua evenimentului',
    fields: [
      { key: 'dayContact', label: 'Cine ne răspunde la telefon în ziua evenimentului (nume și telefon)', type: 'text', hint: 'Altcineva decât mirii sau sărbătoritul, dacă se poate.' },
      { key: 'other', label: 'Altceva ce trebuie să știm', type: 'textarea' },
    ],
  },
];

export const Q_FIELDS = Q_SECTIONS.flatMap((s) => s.fields);
const LIMIT = { time: 5, text: 200, textarea: 3000 };

// Păstrează doar câmpurile cunoscute, tăiate la lungimea maximă. Orele trebuie să fie HH:MM.
export function cleanAnswers(input) {
  const out = {};
  if (!input || typeof input !== 'object') return out;
  for (const f of Q_FIELDS) {
    const v = String(input[f.key] ?? '').trim().slice(0, LIMIT[f.type]);
    if (!v) continue;
    if (f.type === 'time' && !/^([01]\d|2[0-3]):[0-5]\d$/.test(v)) continue;
    out[f.key] = v;
  }
  return out;
}

export const answeredCount = (answers) => Q_FIELDS.filter((f) => answers?.[f.key]).length;
