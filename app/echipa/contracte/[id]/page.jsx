import ContractView from '@/components/views/ContractView';

export const dynamic = 'force-dynamic';

export default function Page(props) {
  return <ContractView zone="team" {...props} />;
}
