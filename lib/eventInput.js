// Verifică detaliile unui eveniment venite din formular (boss sau echipă).
import { EVENT_STATUSES } from './status.js';
import { checkPhone } from './phone.js';

const text = (v, max) => String(v ?? '').trim().slice(0, max);
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

// `partial`: doar câmpurile trimise. `draft`: evenimentul e început, deci telefonul poate lipsi. Întoarce { fields } sau { error }.
export function cleanEvent(b, members, { partial = false, draft = false } = {}) {
  if (!b || typeof b !== 'object') return { error: 'Date invalide.' };
  const f = {};
  const has = (k) => !partial || k in b;

  for (const [k, max] of [['title', 120], ['location', 160], ['address', 200], ['clientName', 80], ['clientEmail', 120]]) {
    if (has(k)) f[k] = text(b[k], max);
  }
  // Telefonul e obligatoriu: la eveniment nou și oricând se trimite. Un draft îl poate primi mai târziu.
  if (has('clientPhone')) {
    const p = checkPhone(b.clientPhone, { required: !draft });
    if (p.error) return { error: p.error, field: 'clientPhone' };
    f.clientPhone = p.phone || '';
  }
  if (has('title') && !f.title && !partial) delete f.title;
  if (partial && 'title' in b && !f.title) return { error: 'Evenimentul are nevoie de un titlu.' };

  if (has('date')) {
    const d = text(b.date, 10);
    if (d && !/^\d{4}-\d{2}-\d{2}$/.test(d)) return { error: 'Dată invalidă.' };
    // „2222” în loc de „2026”: se întâmplă când scrii data repede.
    if (d && (Number(d.slice(0, 4)) < 2015 || Number(d.slice(0, 4)) > new Date().getFullYear() + 10)) return { error: 'Verifică anul din dată.', field: 'date' };
    f.date = d;
  }
  for (const k of ['arriveTime', 'startTime']) {
    if (!has(k)) continue;
    const t = text(b[k], 5);
    if (t && !TIME.test(t)) return { error: 'Oră invalidă. Scrie-o ca 18:30.' };
    f[k] = t;
  }
  if (has('guests')) {
    if (b.guests === '' || b.guests == null) f.guests = null;
    else {
      const n = Number.parseInt(b.guests, 10);
      if (!Number.isFinite(n) || n < 1 || n > 100000) return { error: 'Număr de invitați invalid.' };
      f.guests = n;
    }
  }
  if (has('crew')) {
    if (b.crew === undefined) b.crew = [];
    if (!Array.isArray(b.crew)) return { error: 'Echipa e invalidă.' };
    const known = new Set(members.map((m) => m.slug));
    const crew = [...new Set(b.crew.map(String))];
    if (crew.some((s) => !known.has(s))) return { error: 'Cineva din echipă nu există.' };
    f.crew = crew;
  }
  if (has('status') && b.status !== undefined) {
    if (!EVENT_STATUSES.includes(b.status)) return { error: 'Stare necunoscută.' };
    f.status = b.status;
  }
  // Doar la schimbare: întâlnirea cu clientul și notițele, care stau pe fișă.
  if ('meetingAt' in b) {
    const m = text(b.meetingAt, 16);
    if (m && !/^\d{4}-\d{2}-\d{2}T([01]\d|2[0-3]):[0-5]\d$/.test(m)) return { error: 'Alege și ziua, și ora întâlnirii.', field: 'meetingAt' };
    f.meetingAt = m;
  }
  if (b.called === true) f.called = true;
  if ('notes' in b) f.notes = text(b.notes, 2000);
  return { fields: f };
}
