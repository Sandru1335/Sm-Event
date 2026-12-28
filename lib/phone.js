// Numărul de telefon: verificat și scris la fel peste tot („0722 123 456”). Merge și în browser.
//   • România: 10 cifre care încep cu 0 (0722123456, 0256 123 456), sau cu +40 / 0040 în față
//   • străinătate: + și 8 până la 15 cifre
// Spațiile, punctele, liniuțele și parantezele nu contează.

export const PHONE_HINT = 'Scrie-l ca 0722 123 456 sau +40 722 123 456.';

// Întoarce { phone } (scris frumos) sau { error }. Gol: { phone: '' }, sau eroare cu { required: true }.
export function checkPhone(input, { required = false } = {}) {
  const raw = String(input ?? '').trim();
  if (!raw) return required ? { error: 'Scrie numărul de telefon.' } : { phone: '' };
  if (/[^\d\s+().\-/]/.test(raw)) return { error: `Numărul are litere sau semne în plus. ${PHONE_HINT}` };
  let d = raw.replace(/[^\d+]/g, '');
  if (d.indexOf('+') > 0 || (d.match(/\+/g) || []).length > 1) return { error: `Numărul nu arată bine. ${PHONE_HINT}` };
  if (d.startsWith('00')) d = `+${d.slice(2)}`;
  if (d.startsWith('+40')) d = `0${d.slice(3)}`;
  if (d.startsWith('40') && d.length === 11) d = `0${d.slice(2)}`;

  if (d.startsWith('0')) {
    if (d.length !== 10) return { error: `Un număr din România are 10 cifre (acum ${d.length}). ${PHONE_HINT}` };
    if (!/^0[237]/.test(d)) return { error: `Numerele din România încep cu 07, 02 sau 03. ${PHONE_HINT}` };
    // Mobil: 0722 123 456. Fix: 0256 123 456 (la fel de lung, același grupaj).
    return { phone: `${d.slice(0, 4)} ${d.slice(4, 7)} ${d.slice(7)}` };
  }
  if (d.startsWith('+')) {
    const n = d.slice(1);
    if (n.length < 8 || n.length > 15) return { error: `Un număr din străinătate are între 8 și 15 cifre după +. ${PHONE_HINT}` };
    return { phone: `+${n}` };
  }
  return { error: `Numărul trebuie să înceapă cu 0 sau cu +. ${PHONE_HINT}` };
}
