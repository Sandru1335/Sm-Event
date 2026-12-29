import EquipmentView from '@/components/views/EquipmentView';

export const dynamic = 'force-dynamic';

export default function Page(props) {
  return <EquipmentView zone="boss" {...props} />;
}
