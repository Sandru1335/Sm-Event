import { requirePanel } from '@/lib/session';
import { getSiteMedia, getMembers } from '@/lib/store';
import SettingsShell from './SettingsShell';
import SiteMediaEditor from '@/components/panel/SiteMediaEditor';
import SiteMembers from '@/components/panel/SiteMembers';

export default async function SiteView({ zone }) {
  const session = await requirePanel(zone);
  const [media, members] = await Promise.all([getSiteMedia(), getMembers()]);
  return (
    <SettingsShell session={session} zone={zone} current="/site" lead="Video-urile de pe prima pagină și echipa de la „Meet the team”.">
      <div className="adm-split">
        <SiteMembers members={members.map(({ slug, name }) => ({ slug, name }))} />
        <SiteMediaEditor media={media} />
      </div>
    </SettingsShell>
  );
}
