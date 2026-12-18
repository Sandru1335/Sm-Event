import { redirect } from 'next/navigation';

// Registrul contractelor e acum în Bani. Pagina rămâne doar pentru linkurile vechi.
export default async function Contracts({ searchParams }) {
  const sp = (await searchParams) || {};
  redirect(/^\d{4}$/.test(sp.an || '') ? `/boss/bani?an=${sp.an}` : '/boss/bani');
}
