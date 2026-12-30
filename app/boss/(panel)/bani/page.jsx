import { redirect } from 'next/navigation';

// Pagina se numește acum Contabilitate. Adresa asta rămâne doar pentru linkurile vechi.
export default async function Page({ searchParams }) {
  const sp = (await searchParams) || {};
  redirect(/^\d{4}$/.test(sp.an || '') ? `/boss/contabilitate?an=${sp.an}` : '/boss/contabilitate');
}
