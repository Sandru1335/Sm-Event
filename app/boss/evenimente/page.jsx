import { redirect } from 'next/navigation';

// Lista evenimentelor e la /boss/clienti (meniul Evenimente); o lună anume se vede în Calendar.
// Pagina rămâne doar pentru linkurile vechi.
export default async function Events({ searchParams }) {
  const sp = (await searchParams) || {};
  redirect(/^\d{4}-\d{2}$/.test(sp.luna || '') ? `/boss/calendar?luna=${sp.luna}` : '/boss/clienti');
}
