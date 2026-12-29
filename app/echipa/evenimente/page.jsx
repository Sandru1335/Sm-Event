import { redirect } from 'next/navigation';
import EventsView from '@/components/views/EventsView';

export const dynamic = 'force-dynamic';

// Calendarul echipei stătea aici: linkurile vechi (?vedere=, ?zi=, ?luna=) merg la adresa lui de acum.
export default async function Page(props) {
  const sp = (await props.searchParams) || {};
  const old = Object.entries(sp).filter(([k, v]) => ['vedere', 'zi', 'luna'].includes(k) && typeof v === 'string');
  if (old.length) redirect(`/echipa/calendar?${new URLSearchParams(old)}`);
  return <EventsView zone="team" {...props} />;
}
