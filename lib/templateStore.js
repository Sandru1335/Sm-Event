// Template-urile din bază. Boss-ul le schimbă din Setări; contractele deja făcute și ofertele deja începute rămân cu textul lor.
import { getSetting, setSetting } from './store.js';
import { DEFAULT_TEMPLATES, readClauses } from './templates.js';

const parse = (s) => {
  try {
    return JSON.parse(s || '{}') || {};
  } catch {
    return {};
  }
};

export async function getTemplates() {
  const saved = parse(await getSetting('templates'));
  let clauses = saved.contract?.clauses;
  if (!clauses) {
    // Textul contractului stătea la Firma, într-un singur câmp: rămâne cel folosit până îl schimbă boss-ul de aici.
    const old = readClauses(parse(await getSetting('portal')).terms);
    clauses = old.length ? old : DEFAULT_TEMPLATES.contract.clauses;
  }
  return { offer: { ...DEFAULT_TEMPLATES.offer, ...saved.offer }, contract: { clauses } };
}

export async function saveTemplate(kind, value) {
  const saved = parse(await getSetting('templates'));
  await setSetting('templates', JSON.stringify({ ...saved, [kind]: value }));
}
