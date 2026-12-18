// Next.js rulează asta o dată, când pornește serverul. De aici pornesc sarcinile de fiecare oră.
// Pe Vercel nu: acolo le pornește Vercel Cron, prin /api/cron.
export async function register() {
  if (process.env.NEXT_RUNTIME === 'nodejs' && process.env.SM_NO_JOBS !== '1' && !process.env.VERCEL) {
    const { startJobs } = await import('./lib/jobs.js');
    startJobs();
  }
}
