import MemberView from '@/components/views/MemberView';

export const dynamic = 'force-dynamic';

export default function Page(props) {
  return <MemberView zone="team" {...props} />;
}
