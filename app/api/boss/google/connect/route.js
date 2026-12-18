// Pornește conectarea contului Google: trimite boss-ul la Google, cu un cod de verificare în cookie.
import crypto from 'node:crypto';
import { googleConfig, authUrl } from '@/lib/google';
import { isProd } from '@/lib/auth';
import { fail, requireZone } from '@/lib/http';

export const runtime = 'nodejs';

export async function GET(request) {
  const { response } = await requireZone(request, 'boss');
  if (response) return response;
  if (!googleConfig().configured) return fail('Google nu e setat pe server (GOOGLE_CLIENT_ID și GOOGLE_CLIENT_SECRET).', 409);
  const state = crypto.randomBytes(18).toString('base64url');
  const origin = new URL(request.url).origin;
  return new Response(null, {
    status: 302,
    headers: {
      Location: authUrl(state, origin),
      'Set-Cookie': `sm_google_state=${state}; Path=/api/boss/google; Max-Age=600; HttpOnly; SameSite=Lax${isProd() ? '; Secure' : ''}`,
    },
  });
}
