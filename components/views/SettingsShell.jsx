import PanelBar from '@/components/panel/PanelBar';
import PageHead from '@/components/panel/PageHead';
import SettingsNav from '@/components/panel/SettingsNav';

// Rama paginilor de Setări: meniul, titlul și filele.
export default function SettingsShell({ session, zone, current, lead, children }) {
  return (
    <>
      <PanelBar session={session} zone={zone} />
      <main className="adm-main">
        <PageHead title="Setări" />
        <SettingsNav zone={zone} current={current} />
        {lead && <p className="adm-muted adm-lead">{lead}</p>}
        {children}
      </main>
    </>
  );
}
