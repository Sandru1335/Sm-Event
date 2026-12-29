import EveningView from '@/components/views/EveningView';

export const dynamic = 'force-dynamic';

export default function Page(props) {
  return <EveningView zone="team" {...props} />;
}
