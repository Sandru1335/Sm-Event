// Pe Vercel nu rulează nimic între cereri, așa că sarcinile din lib/jobs.js
// (mesajele automate, emailurile rămase, backup-ul, ștergerea cererilor vechi) pornesc de aici.
// Vercel Cron cheamă ruta după programul din vercel.json, cu antetul Authorization: Bearer CRON_SECRET.

import { runJobs } from '@/lib/jobs';
import { json, fail } from '@/lib/http';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

export async function GET(request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get('authorization') !== `Bearer ${secret}`) return fail('Nu ai acces.', 401);
  return json({ ok: true, ...(await runJobs()) });
}
