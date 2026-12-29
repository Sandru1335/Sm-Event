import Link from 'next/link';
import { baseOf } from '@/lib/base';

export default function PanelMissing({ zone }) {
  return (
    <main className="adm-main">
      <div className="adm-card adm-empty">
        <h1 className="adm-title">Nu e aici</h1>
        <p className="adm-muted">Evenimentul sau pagina a fost ștearsă, ori linkul e greșit.</p>
        <Link href={`${baseOf(zone)}/evenimente`} className="btn btn--small">
          Vezi evenimentele
        </Link>
      </div>
    </main>
  );
}
