import { requireBoss } from '@/lib/session';
import { getSiteMedia, getMembers } from '@/lib/store';
import PanelBar from '@/components/panel/PanelBar';
import SettingsNav from '@/components/panel/SettingsNav';
import SiteMediaEditor from '@/components/panel/SiteMediaEditor';
import SiteMembers from '@/components/panel/SiteMembers';

export const dynamic = 'force-dynamic';

export default async function SitePage() {
  const session = await requireBoss();
  const [media, members] = await Promise.all([getSiteMedia(), getMembers()]);

  return (
    <>
      <PanelBar session={session} zone="boss" />
      <main className="adm-main">
        <h1 className="adm-title">Setări</h1>
        <SettingsNav current="/boss/site" />
        <p className="adm-muted adm-lead">Video-urile de pe prima pagină și echipa de la „Meet the team”.</p>
        <SiteMediaEditor media={media} />
        <SiteMembers members={members.map(({ slug, name }) => ({ slug, name }))} />
      </main>
    </>
  );
}
