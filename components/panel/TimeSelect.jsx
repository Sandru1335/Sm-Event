'use client';

const pad = (n) => String(n).padStart(2, '0');
// Orele din 30 în 30, de la 08:00 până a doua zi la 07:30. O oră veche care nu cade fix rămâne în listă.
export const SLOTS = Array.from({ length: 48 }, (_, i) => {
  const m = (8 * 60 + i * 30) % 1440;
  return `${pad(Math.floor(m / 60))}:${pad(m % 60)}`;
});
export const roundSlot = (t) => (/^\d{2}:\d{2}$/.test(t || '') ? `${t.slice(0, 2)}:${Number(t.slice(3)) < 30 ? '00' : '30'}` : '');

// Ora, aleasă dintr-o listă. `empty`: ce scrie când nu e aleasă nicio oră (fără el, ora e obligatorie).
export default function TimeSelect({ value, empty, ...props }) {
  const list = value && !SLOTS.includes(value) ? [value, ...SLOTS] : SLOTS;
  return (
    <select {...props} {...(props.onChange ? { value } : { defaultValue: value })}>
      {empty && <option value="">{empty}</option>}
      {list.map((t) => (
        <option key={t} value={t}>
          {t}
        </option>
      ))}
    </select>
  );
}
