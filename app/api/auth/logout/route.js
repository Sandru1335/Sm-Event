import { clearedCookie } from '@/lib/auth';
import { json, fail, sameOrigin } from '@/lib/http';

export async function POST(request) {
  if (!sameOrigin(request)) return fail('Cerere respinsă.', 403);
  return json({ ok: true }, 200, { 'Set-Cookie': clearedCookie() });
}
