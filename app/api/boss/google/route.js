// Butoanele Google din Setări: { action: 'sync' | 'backup' | 'disconnect' | 'autoBackup', on }
import { syncAll, backupToDrive, disconnect, setAutoBackup, googleStatus } from '@/lib/google';
import { logActivity } from '@/lib/store';
import { todayInRomania } from '@/lib/dates';
import { json, fail, readJson, requireZone } from '@/lib/http';

export const runtime = 'nodejs';

export async function POST(request) {
  const { session, response } = await requireZone(request, 'boss');
  if (response) return response;
  const b = (await readJson(request)) || {};
  const st = await googleStatus();
  if (b.action === 'autoBackup') {
    await setAutoBackup(b.on);
    return json({ ok: true });
  }
  if (!st.connected) return fail('Google nu e conectat.', 409);
  if (b.action === 'sync') {
    const r = await syncAll(todayInRomania());
    return json({ ok: true, ...r });
  }
  if (b.action === 'backup') {
    const r = await backupToDrive();
    if (r.error) return fail(r.error, 502);
    await logActivity({ zone: 'boss', actor: session.actorName, action: 'a făcut backup în Drive', target: r.name });
    return json({ ok: true, backup: r });
  }
  if (b.action === 'disconnect') {
    await disconnect();
    await logActivity({ zone: 'boss', actor: session.actorName, action: 'a deconectat contul Google' });
    return json({ ok: true });
  }
  return fail('Acțiune necunoscută.');
}
