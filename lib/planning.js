// Setările serii, din Setări → Seara: momentele de pornire pe tip de eveniment,
// cu câte zile înainte se blochează planul pentru client și lista de pregătire.

import { getDb, now } from './db.js';
import { DEFAULT_TEMPLATES, DEFAULT_PREP, DEFAULT_LOCK_DAYS, TEMPLATE_TYPES, cleanTemplates } from './plan.js';

export { TEMPLATE_TYPES };

export async function getPlanSettings() {
  const db = await getDb();
  const r = await db.get("SELECT value FROM settings WHERE key = 'plan'");
  let saved = {};
  try {
    saved = r ? JSON.parse(r.value) : {};
  } catch {}
  const templates = Object.fromEntries(TEMPLATE_TYPES.map((t) => [t, saved.templates?.[t] ?? DEFAULT_TEMPLATES[t]]));
  return { templates, lockDays: saved.lockDays ?? DEFAULT_LOCK_DAYS, prep: saved.prep ?? DEFAULT_PREP };
}

export async function setPlanSettings({ templates, lockDays, prep }) {
  const db = await getDb();
  const value = {
    templates: cleanTemplates(templates),
    lockDays,
    prep: [...new Set(prep.map((s) => String(s).trim().slice(0, 60)).filter(Boolean))].slice(0, 30),
  };
  await db.run(
    `INSERT INTO settings (key, value, updated_at) VALUES ('plan', ?, ?)
     ON CONFLICT (key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`,
    [JSON.stringify(value), now()]
  );
  return value;
}
