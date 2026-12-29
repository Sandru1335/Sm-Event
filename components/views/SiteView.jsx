import { requirePanel } from '@/lib/session';
import { getSiteMedia, getMembers } from '@/lib/store';
import SettingsShell from './SettingsShell';
import SiteMediaEditor from '@/components/panel/SiteMediaEditor';
import SiteMembers from '@/components/panel/SiteMembers';

export default async function SiteView({ zone }) {
  await requirePanel(zone);
  const [media, members] = await Promise.all([getSiteMedia(), getMembers()]);
  // Ce mai are de pus fiecare, ca să se vadă fără să deschizi profilurile pe rând.
  const missing = (m) => [!m.photo && !m.video && 'poza', !m.bio && 'descrierea', !m.email && 'emailul'].filter(Boolean);
  return (
    <SettingsShell zone={zone} current="/site">
      <div className="adm-split">
        <SiteMembers members={members.map((m) => ({ slug: m.slug, name: m.name, missing: missing(m) }))} />
        <SiteMediaEditor media={media} />
      </div>
    </SettingsShell>
  );
}
