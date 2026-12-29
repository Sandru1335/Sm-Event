import SheetView from '@/components/views/SheetView';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Fișă eveniment | Sound Masters', robots: { index: false, follow: false } };

export default function Page(props) {
  return <SheetView zone="team" {...props} />;
}
