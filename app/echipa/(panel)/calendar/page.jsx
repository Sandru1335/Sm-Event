import { redirect } from 'next/navigation';

// Calendarul e acum în Evenimente. Pagina rămâne doar pentru linkurile vechi.
export default async function Page({ searchParams }) {
  const keep = Object.entries((await searchParams) || {}).filter(([k, v]) => ['vedere', 'zi', 'luna'].includes(k) && typeof v === 'string');
  redirect(`/echipa/evenimente${keep.length ? `?${new URLSearchParams(keep)}` : ''}`);
}
