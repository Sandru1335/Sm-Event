import Link from 'next/link';
import PanelNav from './PanelNav';
import UserMenu from './UserMenu';
import { baseOf } from '@/lib/base';

// Meniul panoului. Pe calculator stă în stânga, pe telefon jos, iar contul (cu Setările) sus, în dreapta.
export default function PanelBar({ session, zone }) {
  return (
    <header className="adm-bar">
      <Link href={baseOf(zone)} className="adm-brand">
        Sound Masters <span>{zone === 'boss' ? 'boss' : 'echipa'}</span>
      </Link>
      <PanelNav zone={zone} />
      <UserMenu zone={zone} name={session.actorName} />
    </header>
  );
}
