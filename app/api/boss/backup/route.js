// Descarcă o copie a bazei de date (.json.gz). Merge și fără Google.
import { backupFile } from '@/lib/backup';
import { logActivity } from '@/lib/store';
import { requireZone } from '@/lib/http';

export const runtime = 'nodejs';

export async function GET(request) {
  const { session, response } = await requireZone(request, 'boss');
  if (response) return response;
  const f = await backupFile();
  await logActivity({ zone: 'boss', actor: session.actorName, action: 'a descărcat backup-ul', target: f.name });
  return new Response(f.buffer, {
    headers: {
      'Content-Type': 'application/gzip',
      'Content-Disposition': `attachment; filename="${f.name}"`,
      'Cache-Control': 'no-store',
    },
  });
}
