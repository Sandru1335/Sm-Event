import HomeView from '@/components/views/HomeView';

export const dynamic = 'force-dynamic';

export default function Page(props) {
  return <HomeView zone="team" {...props} />;
}
