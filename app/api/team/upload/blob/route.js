// Pe Vercel: browserul cere aici voie să urce o poză sau un video direct în Vercel Blob.
//   GET  → { on: true|false }, dacă serverul folosește Vercel Blob
//   POST → protocolul lui @vercel/blob/client (token de urcare, apoi confirmarea de la Vercel)
// Voie primește doar cine e intrat în zona potrivită, doar pentru tipul și mărimea permise.
// După urcare, browserul trimite linkul la PUT /api/team/upload, care îl pune în profil.

import { handleUpload } from '@vercel/blob/client';
import { json, fail, requireZone } from '@/lib/http';
import { IMAGE, VIDEO, LIMIT, blobOn, blobPrefix, parseTarget } from '@/lib/uploads';

export const runtime = 'nodejs';

export async function GET() {
  return json({ on: blobOn() });
}

export async function POST(request) {
  if (!blobOn()) return fail('Vercel Blob nu e pornit pe acest server.', 409);
  const body = await request.json().catch(() => null);
  if (!body) return fail('Cerere invalidă.');
  try {
    const out = await handleUpload({
      body,
      request,
      onBeforeGenerateToken: async (pathname, clientPayload) => {
        let query = '';
        try {
          query = JSON.parse(clientPayload || '{}').query || '';
        } catch {}
        const t = parseTarget(new URLSearchParams(query));
        if (t.error) throw new Error(t.error);
        const { response } = await requireZone(request, t.zone);
        if (response) throw new Error((await response.json()).error);
        if (!pathname.startsWith(blobPrefix(t))) throw new Error('Nume de fișier invalid.');
        return {
          allowedContentTypes: Object.keys(t.kind === 'video' ? VIDEO : IMAGE),
          maximumSizeInBytes: LIMIT[t.kind],
          addRandomSuffix: true,
        };
      },
      onUploadCompleted: async () => {},
    });
    return json(out);
  } catch (err) {
    return fail(err.message || 'Urcarea nu a pornit.', 400);
  }
}
