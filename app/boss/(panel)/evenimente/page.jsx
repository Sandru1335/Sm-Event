import { redirect } from 'next/navigation';
import EventsView from '@/components/views/EventsView';

export const dynamic = 'force-dynamic';

// Linkurile vechi cu o lună (?luna=2027-05) merg în Calendar.
export default async function Page(props) {
  const sp = (await props.searchParams) || {};
  if (/^\d{4}-\d{2}$/.test(sp.luna || '')) redirect(`/boss/calendar?luna=${sp.luna}`);
  return <EventsView zone="boss" {...props} />;
}
