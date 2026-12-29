import WarehouseView from '@/components/views/WarehouseView';

export const dynamic = 'force-dynamic';

export default function Page(props) {
  return <WarehouseView zone="team" {...props} />;
}
