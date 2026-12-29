import EventView from '@/components/views/EventView';

export const dynamic = 'force-dynamic';

export default function Page(props) {
  return <EventView zone="team" {...props} />;
}
