// Ce rulează singur pe server, o dată pe oră (pe Vercel, o dată pe zi): mesajele automate, emailurile care n-au plecat,
// backup-ul zilnic în Drive și amortizarea evenimentelor confirmate care au avut loc.
// Pornește din instrumentation.js când pornește serverul.

import { processOutbox } from './mail.js';
import { backupIfDue } from './google.js';
import { purgeOldLeads } from './store.js';
import { runAutoMessages } from './automessages.js';
import { settleDoneEvents } from './events.js';
import { todayInRomania } from './dates.js';

export async function runJobs() {
  const out = {};
  out.auto = await runAutoMessages().catch((e) => ({ error: e.message }));
  out.mail = await processOutbox().catch((e) => ({ error: e.message }));
  out.backup = await backupIfDue().catch((e) => ({ error: e.message }));
  out.purge = await purgeOldLeads().catch((e) => ({ error: e.message }));
  out.settle = await settleDoneEvents(todayInRomania()).catch((e) => ({ error: e.message }));
  return out;
}

export function startJobs() {
  const g = globalThis;
  if (g.__smJobs) return;
  const tick = () => runJobs().catch((e) => console.error('[sarcini]', e.message));
  g.__smJobs = setInterval(tick, 60 * 60e3);
  g.__smJobs.unref?.();
  setTimeout(tick, 60e3).unref?.();
}
