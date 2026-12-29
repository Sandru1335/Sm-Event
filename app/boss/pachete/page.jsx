import PackagesView from '@/components/views/PackagesView';

export const dynamic = 'force-dynamic';

export default function Page(props) {
  return <PackagesView zone="boss" {...props} />;
}
