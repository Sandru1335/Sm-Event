// Statusurile evenimentului și ce lipsește din el. Fișier fără server: îl folosesc și paginile, și calendarul din browser.

export const EVENT_STATUSES = ['draft', 'neconfirmat', 'confirmat', 'terminat', 'anulat'];
export const EVENT_STATUS_LABEL = {
  draft: 'Draft',
  neconfirmat: 'Neconfirmat',
  confirmat: 'Confirmat',
  incomplet: 'Informație incompletă',
  terminat: 'Terminat',
  anulat: 'Anulat',
};

// Ce poate alege echipa: de la „Confirmat” încolo (contract, bani) hotărăște boss-ul.
const TEAM_STATUSES = ['draft', 'neconfirmat', 'anulat'];
export const teamMayMove = (from, to, hasContract) => !hasContract && TEAM_STATUSES.includes(from) && TEAM_STATUSES.includes(to);

// Ce mai e de completat la un eveniment care urmează. Cele trecute, terminate și anulate nu mai avertizează.
export function missingInfo(e, today) {
  if (['terminat', 'anulat'].includes(e.status) || (e.date && e.date < today)) return [];
  return [!e.date && 'data', !e.startTime && 'ora', !e.location && 'locația', !e.crew.length && 'DJ-ul', !e.clientPhone && 'telefonul'].filter(Boolean);
}

// Statusul care se vede. „Informație incompletă” nu se alege: apare singur la un eveniment confirmat din care lipsește ceva.
export const shownStatus = (status, missing = []) => (status === 'confirmat' && missing.length ? 'incomplet' : status);
