import EventsView from '@/components/views/EventsView';

export const dynamic = 'force-dynamic';

export default function Page(props) {
  return <EventsView zone="boss" {...props} />;
}
