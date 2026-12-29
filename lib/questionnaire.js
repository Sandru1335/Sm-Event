// Restul planificării, după programul și muzica serii (care stau în planul pe momente, lib/plan.js):
// locația și cine ne răspunde în ziua evenimentului.
// Aceeași listă de câmpuri e folosită de pagina clientului, de pagina evenimentului și de fișa A4.

export const Q_SECTIONS = [
  {
    title: 'Locația',
    fields: [
      { key: 'address', label: 'Adresa exactă', short: 'Adresa', type: 'text' },
      { key: 'setupFrom', label: 'De la ce oră putem intra să montăm', short: 'Montaj de la', type: 'time' },
      { key: 'access', label: 'Acces în sală', type: 'textarea', hint: 'Etaj, lift, scări, unde parcăm duba.' },
      { key: 'venueContact', label: 'Persoana de contact de la locație (nume și telefon)', short: 'Contact la locație', type: 'text' },
    ],
  },
  {
    title: 'În ziua evenimentului',
    fields: [
      { key: 'dayContact', label: 'Cine ne răspunde la telefon în ziua evenimentului (nume și telefon)', short: 'Contact în ziua evenimentului', type: 'text', hint: 'Altcineva decât mirii sau sărbătoritul, dacă se poate.' },
      { key: 'other', label: 'Altceva ce trebuie să știm', short: 'De știut', type: 'textarea' },
    ],
  },
];

export const Q_FIELDS = Q_SECTIONS.flatMap((s) => s.fields);
const LIMIT = { time: 5, text: 200, textarea: 3000 };

// Răspunsurile pe care le arătăm echipei: fără adresa pe care o avem deja pe eveniment (clientul doar a confirmat-o).
export function answersFor(event) {
  const { address, ...rest } = event.answers || {};
  const plain = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9ăâîșț]/g, '');
  const [a, b] = [plain(address), plain(event.address)];
  return !address || (b && (a.includes(b) || b.includes(a))) ? rest : { address, ...rest };
}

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
