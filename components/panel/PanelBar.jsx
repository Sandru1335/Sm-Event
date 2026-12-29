import Link from 'next/link';
import LogoutButton from './LogoutButton';
import PanelNav from './PanelNav';

// Meniul panoului. Pe calculator stă în stânga, pe telefon jos. Echipa și boss-ul au fiecare zona lor, cu parola ei.
export default function PanelBar({ session, zone }) {
  const boss = zone === 'boss';
  return (
    <header className="adm-bar">
      <Link href={boss ? '/boss' : '/echipa'} className="adm-brand">
        Sound Masters <span>{boss ? 'boss' : 'echipa'}</span>
      </Link>
      <PanelNav zone={boss ? 'boss' : 'team'} />
      <div className="adm-bar__user">
        {boss ? (
          <span>{session.actorName}</span>
        ) : (
          <Link href={`/echipa/membri/${session.actor}`} title="Profilul tău">
            {session.actorName}
          </Link>
        )}
        {!boss && (
          <Link href="/echipa/cine" className="adm-muted adm-small">
            schimbă
          </Link>
        )}
        <LogoutButton to={boss ? '/boss/intra' : '/echipa/intra'} />
      </div>
    </header>
  );
}
