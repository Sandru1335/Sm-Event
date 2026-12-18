import { requireBoss } from '@/lib/session';
import { getPackages } from '@/lib/sales';
import PanelBar from '@/components/panel/PanelBar';
import SettingsNav from '@/components/panel/SettingsNav';
import PackagesEditor from '@/components/panel/PackagesEditor';

export const dynamic = 'force-dynamic';

export default async function PackagesPage() {
  const session = await requireBoss();
  const packages = await getPackages();

  return (
    <>
      <PanelBar session={session} zone="boss" />
      <main className="adm-main">
        <h1 className="adm-title">Setări</h1>
        <SettingsNav current="/boss/pachete" />
        <p className="adm-muted adm-lead">
          Prețurile de bază pentru oferte. Într-o ofertă poți schimba prețul doar pentru clientul respectiv. Aici rămâne prețul standard.
        </p>
        <PackagesEditor packages={packages} />
      </main>
    </>
  );
}
