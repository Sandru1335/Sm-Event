import SiteView from '@/components/views/SiteView';

export const dynamic = 'force-dynamic';

export default function Page(props) {
  return <SiteView zone="boss" {...props} />;
}
