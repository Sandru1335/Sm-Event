import CalendarView from '@/components/views/CalendarView';

export const dynamic = 'force-dynamic';

export default function Page(props) {
  return <CalendarView zone="boss" {...props} />;
}
